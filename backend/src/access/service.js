const { randomUUID } = require("node:crypto");
const { readConfig, createTokens, hashToken, uuid, fail } = require("./tokens");
const { createStorage } = require("./storage");

function publicGrant(g) {
    return { grantId: g.grantId, referralId: g.referralId, recipientId: g.recipientId,
        backend: g.backend, recordIds: g.records.map(r => r.recordId), expiresAt: g.expiresAt,
        status: g.status === "ACTIVE" && g.expiresAt <= new Date() ? "EXPIRED" : g.status,
        revokedAt: g.revokedAt, denySubmittedAt: g.denySubmittedAt };
}

function createAccessService({ prisma, config = readConfig(), tokens = createTokens(config), storage = createStorage(config) }) {
    const audit = (tx, actor, actionType, resourceId, ipAddress) => tx.auditLog.create({
        data: { userId: actor.userId, actionType, resourceId, ipAddress }
    });
    // Serialize changes to one referral, including patient consent withdrawal.
    async function referralForUpdate(tx, referralId) {
        await tx.$queryRaw`SELECT referral_id FROM referrals WHERE referral_id = ${referralId}::uuid FOR UPDATE`;
        const referral = await tx.referral.findUnique({ where: { referralId }, include: { patient: true } });
        if (!referral) throw fail(404, "Referral not found.");
        return referral;
    }
    async function markRevoked(tx, actor, where, ip) {
        const grants = await tx.accessGrant.findMany({ where: { ...where, status: "ACTIVE" } });
        for (const grant of grants) {
            await tx.accessGrant.update({ where: { grantId: grant.grantId },
                data: { status: "REVOKED", revokedAt: new Date(), tokenHash: null } });
            await audit(tx, actor, "ACCESS_REVOKE", grant.grantId, ip);
        }
    }
    async function revokeAws(grant) {
        if (grant.backend !== "aws") return;
        try {
            await tokens.revoke(grant);
            await prisma.accessGrant.update({ where: { grantId: grant.grantId }, data: { denySubmittedAt: new Date() } });
        } catch {
            throw fail(503, "Application access is revoked, but AWS revocation failed. Retry this revoke request.");
        }
    }

    async function grantAccess(actor, body, ip) {
        const referralId = uuid(body?.referralId, "referralId");
        if (!Array.isArray(body.recordIds) || !body.recordIds.length || body.recordIds.length > 20) {
            throw fail(400, "Select between 1 and 20 recordIds.");
        }
        const recordIds = body.recordIds.map(id => uuid(id, "recordId"));
        if (new Set(recordIds).size !== recordIds.length) throw fail(400, "Duplicate recordIds.");
        if (body.durationSeconds !== undefined && body.durationSeconds !== 900) {
            throw fail(400, "Grants last 900 seconds (15 minutes).");
        }
        try {
            return await prisma.$transaction(async tx => {
                const referral = await referralForUpdate(tx, referralId);
                if (referral.refProviderId !== actor.userId) throw fail(403, "Only the referring provider may grant access.");
                const consent = referral.patient.userId && await tx.consent.findFirst({ where: {
                    referralId, patientId: referral.patientId, grantedBy: referral.patient.userId,
                    isActive: true, revokedAt: null
                } });
                if (!consent) throw fail(409, "Active patient consent is required.");
                const recipient = await tx.user.findFirst({ where: { userId: referral.recProviderId,
                    role: { rolePermissions: { some: { permission: { permissionName: "access:grant" } } } } } });
                if (!recipient) throw fail(409, "The receiving provider is not eligible.");
                const records = await tx.record.findMany({ where: { recordId: { in: recordIds },
                    patientId: referral.patientId, referrals: { some: { referralId } } } });
                if (records.length !== recordIds.length) throw fail(403, "Records must belong to this patient and referral.");
                if (records.some(r => !r.storageKey || r.storageBackend !== config.backend)) {
                    throw fail(409, "Records need storage mappings matching ACCESS_BACKEND.");
                }
                const existing = await tx.accessGrant.findFirst({ where: { referralId, status: "ACTIVE", expiresAt: { gt: new Date() } } });
                if (existing) throw fail(409, "Revoke the existing grant before issuing another.");
                const grantId = randomUUID();
                const grant = { grantId, referralId, consentId: consent.consentId, grantedBy: actor.userId,
                    recipientId: referral.recProviderId, status: "ACTIVE", backend: config.backend,
                    roleArn: config.backend === "aws" ? config.roleArn : null,
                    bucket: config.backend === "aws" ? config.bucket : null,
                    sessionName: `pp-${grantId}`, expiresAt: new Date(Date.now() + 900000),
                    records: records.map(r => ({ recordId: r.recordId, storageKey: r.storageKey })) };
                // Keep this prototype synchronous. No credentials leave a failed
                // transaction; a lost STS response expires at the fixed deadline.
                const credentials = await tokens.issue(grant);
                const saved = await tx.accessGrant.create({ data: { ...grant,
                    tokenHash: credentials.token ? hashToken(credentials.token) : null,
                    records: { create: grant.records } }, include: { records: true } });
                await audit(tx, actor, "ACCESS_GRANT", grantId, ip);
                return { grant: publicGrant(saved), credentials,
                    ...(config.backend === "aws" ? { bucket: grant.bucket, region: config.region, objects: grant.records } : {}) };
            }, { timeout: 25000 });
        } catch (error) {
            if (error.expose) throw error;
            throw fail(503, "Unable to issue access. No credentials were returned; please try again.");
        }
    }

    async function revokeAccess(actor, id, ip) {
        const grantId = uuid(id, "grantId");
        const grant = await prisma.$transaction(async tx => {
            const found = await tx.accessGrant.findUnique({ where: { grantId } });
            if (!found) throw fail(404, "Grant not found.");
            await referralForUpdate(tx, found.referralId);
            if (found.grantedBy !== actor.userId) throw fail(403, "Only the granting provider may revoke this grant.");
            await markRevoked(tx, actor, { grantId }, ip);
            return tx.accessGrant.findUnique({ where: { grantId }, include: { records: true } });
        });
        // Repeating the endpoint retries AWS even when the row is already revoked.
        await revokeAws(grant);
        return publicGrant(await prisma.accessGrant.findUnique({ where: { grantId }, include: { records: true } }));
    }

    async function readRecord(actor, id, record, token, ip) {
        const grantId = uuid(id, "grantId"), recordId = uuid(record, "recordId");
        async function check() {
            const grant = await prisma.accessGrant.findUnique({ where: { grantId },
                include: { records: true, consent: true, referral: true } });
            if (!grant || grant.recipientId !== actor.userId) throw fail(404, "Grant not found.");
            if (grant.status !== "ACTIVE" || grant.expiresAt <= new Date() || !grant.consent.isActive || grant.consent.revokedAt ||
                grant.referral.recProviderId !== actor.userId) throw fail(403, "Access has expired or been revoked.");
            if (grant.backend !== "local") throw fail(400, "Use the issued AWS credentials to read the selected S3 objects.");
            if (!token || hashToken(token) !== grant.tokenHash) throw fail(401, "Valid access token required.");
            const scope = grant.records.find(r => r.recordId === recordId);
            if (!scope) throw fail(403, "Record is outside this grant's scope.");
            return scope;
        }
        const scope = await check();
        const data = await storage.readLocal(scope.storageKey);
        await check();
        await audit(prisma, actor, "RECORD_ACCESS", recordId, ip);
        return data;
    }

    async function grantConsent(actor, body, ip) {
        const referralId = uuid(body?.referralId, "referralId");
        return prisma.$transaction(async tx => {
            const referral = await referralForUpdate(tx, referralId);
            if (referral.patient.userId !== actor.userId) throw fail(403, "You may consent only for your own referral.");
            const existing = await tx.consent.findFirst({ where: { referralId, grantedBy: actor.userId, isActive: true, revokedAt: null } });
            if (existing) return existing;
            const consent = await tx.consent.create({ data: { referralId, patientId: referral.patientId, grantedBy: actor.userId } });
            await audit(tx, actor, "CONSENT_GRANT", consent.consentId, ip);
            return consent;
        });
    }

    async function revokeConsent(actor, id, ip) {
        const consentId = uuid(id, "consentId");
        const consent = await prisma.$transaction(async tx => {
            const found = await tx.consent.findUnique({ where: { consentId } });
            if (!found) throw fail(404, "Consent not found.");
            const referral = await referralForUpdate(tx, found.referralId);
            if (referral.patient.userId !== actor.userId) throw fail(403, "You may revoke only your own consent.");
            const changed = await tx.consent.updateMany({ where: { consentId, isActive: true }, data: { isActive: false, revokedAt: new Date() } });
            if (changed.count) await audit(tx, actor, "CONSENT_REVOKE", consentId, ip);
            await markRevoked(tx, actor, { consentId }, ip);
            return tx.consent.findUnique({ where: { consentId } });
        });
        const grants = await prisma.accessGrant.findMany({ where: { consentId, status: "REVOKED" } });
        for (const grant of grants) await revokeAws(grant);
        return { consent, awsPendingPropagation: grants.some(g => g.backend === "aws" && g.expiresAt > new Date()) };
    }
    return { grantAccess, revokeAccess, readRecord, grantConsent, revokeConsent };
}

let service;
function getAccessService() {
    return service ||= createAccessService({ prisma: require("../lib/prisma") });
}

module.exports = { createAccessService, getAccessService };
