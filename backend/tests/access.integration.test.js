const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID, randomBytes } = require("node:crypto");
const { once } = require("node:events");
const {createPatientRecordPdf} = require("./fixtures/patientRecordPdf");

// Refuse to use the developer's normal database or a remote database.
const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl) throw new Error("Set TEST_DATABASE_URL to an isolated PostgreSQL database ending in _test.");
const parsed = new URL(databaseUrl);
if (!["localhost", "127.0.0.1"].includes(parsed.hostname) || !parsed.pathname.endsWith("_test")) {
    throw new Error("Integration tests require a local database ending in _test.");
}
Object.assign(process.env, { DATABASE_URL: databaseUrl, DEV_AUTH_ENABLED: "true", NODE_ENV: "test",
    ACCESS_BACKEND: "local", FILE_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
 });
const prisma = require("../src/lib/prisma");
const app = require("../src/app");
const { ROLE_PERMISSIONS } = require("../src/auth/permissions");
const { createStorage } = require("../src/access/storage");
const { createAccessService } = require("../src/access/service");

const { readConfig, hashToken } = require("../src/access/tokens");
const config = readConfig();
const orgIds = [], storageKeys = [];
let server, base;

before(async () => {
    for (const [roleName, names] of Object.entries(ROLE_PERMISSIONS)) {
        const role = await prisma.role.upsert({ where: { roleName }, update: {}, create: { roleName } });
        for (const permissionName of names) {
            const [resource, action] = permissionName.split(":");
            const permission = await prisma.permission.upsert({ where: { permissionName }, update: {},
                create: { permissionName, resource, action } });
            await prisma.rolePermission.upsert({ where: { roleId_permissionId: {
                roleId: role.roleId, permissionId: permission.permissionId } }, update: {},
                create: { roleId: role.roleId, permissionId: permission.permissionId } });
        }
    }
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
    for (const key of storageKeys) await createStorage(config).remove(key);
    // Delete only fixtures created by this run, never truncate shared tables.
    const users = (await prisma.user.findMany({ where: { orgId: { in: orgIds } } })).map(u => u.userId);
    const referrals = (await prisma.referral.findMany({ where: { refProviderId: { in: users } } })).map(r => r.referralId);
    const grants = (await prisma.accessGrant.findMany({ where: { referralId: { in: referrals } } })).map(g => g.grantId);
    await prisma.auditLog.deleteMany({ where: { OR: [{ userId: { in: users } }, { resourceId: { in: grants } }] } });
    await prisma.accessGrantRecord.deleteMany({ where: { grantId: { in: grants } } });
    await prisma.accessGrant.deleteMany({ where: { grantId: { in: grants } } });
    await prisma.consent.deleteMany({ where: { referralId: { in: referrals } } });
    await prisma.referralRecord.deleteMany({ where: { referralId: { in: referrals } } });
    await prisma.referralStatusHistory.deleteMany({ where: { referralId: { in: referrals } } });
    await prisma.referralAlert.deleteMany({ where: { referralId: { in: referrals } } });
    await prisma.referral.deleteMany({ where: { referralId: { in: referrals } } });
    await prisma.record.deleteMany({ where: { uploadedBy: { in: users } } });
    await prisma.patient.deleteMany({ where: { userId: { in: users } } });
    await prisma.user.deleteMany({ where: { userId: { in: users } } });
    await prisma.organization.deleteMany({ where: { orgId: { in: orgIds } } });
    await prisma.$disconnect();
});

async function fixture(backend = "local") {
    const org = await prisma.organization.create({ data: { name: "Access integration fixture", type: "Test" } });
    orgIds.push(org.orgId);
    async function user(roleName) {
        const role = await prisma.role.findUnique({ where: { roleName } });
        return prisma.user.create({ data: { orgId: org.orgId, roleId: role.roleId,
            email: `${randomUUID()}@access.test`, name: "Synthetic user" } });
    }
    const [grantor, recipient, outsider, patientUser, staff] = await Promise.all([
        user("PROVIDER"), user("PROVIDER"), user("PROVIDER"), user("PATIENT"), user("ADMIN_STAFF")
    ]);
    const patient = await prisma.patient.create({ data: { userId: patientUser.userId,
        firstName: "Synthetic", dob: new Date("1990-01-01") } });
    const referral = await prisma.referral.create({ data: { patientId: patient.patientId,
        refProviderId: grantor.userId, recProviderId: recipient.userId } });
    const record = await prisma.record.create({ data: { patientId: patient.patientId, uploadedBy: grantor.userId,
        fileType: "application/pdf", storageBackend: backend, storageKey: `records/${patient.patientId}/${randomUUID()}`,
        referrals: { create: { referralId: referral.referralId } } } });
    const consent = await prisma.consent.create({ data: { patientId: patient.patientId, referralId: referral.referralId,
        grantedBy: patientUser.userId } });
    return { grantor, recipient, outsider, patientUser, staff, patient, referral, record, consent,
        body: { referralId: referral.referralId, recordIds: [record.recordId] } };
}

async function request(path, user, body, method = "POST", headers = {}) {
    const response = await fetch(`${base}${path}`, { method,
        headers: { ...(user ? { "x-dev-user": user.email } : {}),
            ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
        body: body ? JSON.stringify(body) : undefined });
    const data = response.headers.get("content-type")?.includes("json") ? await response.json() : await response.text();
    return { status: response.status, data, headers: response.headers };
}

test("grant checks authentication, permissions, ownership, consent, and record scope", async () => {
    const f = await fixture(), other = await fixture();
    assert.equal((await request("/api/access/grant", null, f.body)).status, 401);
    for (const user of [f.staff, f.patientUser, f.outsider]) {
        assert.equal((await request("/api/access/grant", user, f.body)).status, 403);
    }
    for (const body of [{}, { ...f.body, recordIds: [] }, { ...f.body, recordIds: ["invalid"] }]) {
        assert.equal((await request("/api/access/grant", f.grantor, body)).status, 400);
    }
    // Even a bad referral attachment must never grant another patient's record.
    await prisma.referralRecord.create({ data: { referralId: f.referral.referralId, recordId: other.record.recordId } });
    assert.equal((await request("/api/access/grant", f.grantor, { ...f.body, recordIds: [other.record.recordId] })).status, 403);
    await prisma.consent.update({ where: { consentId: f.consent.consentId }, data: { isActive: false } });
    assert.equal((await request("/api/access/grant", f.grantor, f.body)).status, 409);
});

test("upload, grant, scoped download, and idempotent revoke work end to end", async () => {
    const f = await fixture();

    // Generate a real PDF matching this fixture's patient.
    const pdf = createPatientRecordPdf(f.patient.firstName);

    const form = new FormData();
    form.append("referralId", f.referral.referralId);
    form.append(
        "file",
        new Blob([pdf], { type: "application/pdf" }),
        "synthetic.pdf"
    );

    const upload = await fetch(`${base}/api/upload`, {
        method: "POST",
        headers: {
            "x-dev-user": f.grantor.email
        },
        body: form
    });

    const record = await upload.json();

    assert.equal(upload.status, 200, JSON.stringify(record));

    const storedRecord = await prisma.record.findUnique({
        where: { recordId: record.recordId }
    });

    storageKeys.push(storedRecord.storageKey);

    assert.equal(record.patientNameMatched, true);

    const response = await request(
        "/api/access/grant",
        f.grantor,
        {
            ...f.body,
            recordIds: [record.recordId]
        }
    );

    assert.equal(response.status, 201);
    assert.equal(response.headers.get("cache-control"), "no-store");

    const {
        grant: g,
        credentials: { token }
    } = response.data;

    const stored = await prisma.accessGrant.findUnique({
        where: { grantId: g.grantId }
    });

    assert.equal(stored.tokenHash, hashToken(token));
    assert.ok(!JSON.stringify(stored).includes(token));

    const path =
        `/api/access/${g.grantId}/records/${record.recordId}`;

    const headers = {
        authorization: `Bearer ${token}`
    };

    assert.equal(
        (await request(path, f.outsider, null, "GET", headers)).status,
        404
    );

    assert.equal(
        (await request(path, f.recipient, null, "GET")).status,
        401
    );

    // Verify that encryption/storage/download preserve the exact PDF bytes.
    const download = await fetch(`${base}${path}`, {
        headers: {
            "x-dev-user": f.recipient.email,
            ...headers
        }
    });

    assert.equal(download.status, 200);

    assert.deepEqual(
        Buffer.from(await download.arrayBuffer()),
        pdf
    );

    assert.equal(
        (
            await request(
                `/api/access/${g.grantId}/records/${f.record.recordId}`,
                f.recipient,
                null,
                "GET",
                headers
            )
        ).status,
        403
    );

    assert.equal(
        (
            await request(
                `/api/access/${g.grantId}/revoke`,
                f.outsider
            )
        ).status,
        403
    );

    const revoked = await request(
        `/api/access/${g.grantId}/revoke`,
        f.grantor
    );

    const repeated = await request(
        `/api/access/${g.grantId}/revoke`,
        f.grantor
    );

    assert.equal(revoked.status, 200);

    assert.equal(
        repeated.data.grant.revokedAt,
        revoked.data.grant.revokedAt
    );

    assert.equal(
        (await request(path, f.recipient, null, "GET", headers)).status,
        403
    );

    assert.equal(
        await prisma.auditLog.count({
            where: {
                resourceId: g.grantId,
                actionType: "ACCESS_REVOKE"
            }
        }),
        1
    );
});

test("a mismatching patient name is rejected before a record is created", async () => {
    const f = await fixture();

    const before = await prisma.record.count({
        where: { patientId: f.patient.patientId }
    });

    const form = new FormData();
    form.append("referralId", f.referral.referralId);
    form.append(
        "file",
        new Blob(
            [createPatientRecordPdf("Different")],
            { type: "application/pdf" }
        ),
        "wrong-patient.pdf"
    );

    const response = await fetch(`${base}/api/upload`, {
        method: "POST",
        headers: {
            "x-dev-user": f.grantor.email
        },
        body: form
    });

    const body = await response.json();

    assert.equal(response.status, 422);
    assert.match(body.error, /does not match/i);

    assert.equal(
        await prisma.record.count({
            where: { patientId: f.patient.patientId }
        }),
        before
    );

    assert.equal(
        await prisma.auditLog.count({
            where: {
                userId: f.grantor.userId,
                actionType: "RECORD_UPLOAD"
            }
        }),
        0
    );
});

test("expiration and patient consent withdrawal invalidate issued tokens", async () => {
    const f = await fixture();
    const first = (await request("/api/access/grant", f.grantor, f.body)).data;
    await prisma.accessGrant.update({ where: { grantId: first.grant.grantId }, data: { expiresAt: new Date(0) } });
    const read = (g, token) => request(`/api/access/${g.grantId}/records/${f.record.recordId}`, f.recipient,
        null, "GET", { authorization: `Bearer ${token}` });
    assert.equal((await read(first.grant, first.credentials.token)).status, 403);
    const second = (await request("/api/access/grant", f.grantor, f.body)).data;
    assert.equal((await request(`/api/consents/${f.consent.consentId}/revoke`, f.patientUser)).status, 200);
    assert.equal((await read(second.grant, second.credentials.token)).status, 403);
    const granted = await request(
        "/api/consents/grant",
        f.patientUser,
        { referralId: f.referral.referralId }
    );
    assert.equal(granted.status, 201);
    assert.equal(granted.data.consent.isActive, true);
    assert.equal(
        (await read(second.grant, second.credentials.token)).status,
        403
    );
});

test("duplicate grants are rejected and issuance failure creates no active grant", async () => {
    const f = await fixture();
    const responses = await Promise.all([request("/api/access/grant", f.grantor, f.body), request("/api/access/grant", f.grantor, f.body)]);
    assert.deepEqual(responses.map(r => r.status).sort(), [201, 409]);
    const other = await fixture();
    const service = createAccessService({ prisma, config, tokens: {
        async issue() { throw new Error("Synthetic issuance failure"); }
    } });
    await assert.rejects(service.grantAccess(other.grantor, other.body), { status: 503 });
    assert.equal(await prisma.accessGrant.count({ where: { referralId: other.referral.referralId } }), 0);
});

test("AWS revocation failure is reported and repeating revoke retries without duplicate audit events", async () => {
    const f = await fixture("aws");
    let fail = true, attempts = 0;
    const service = createAccessService({ prisma, config: { ...config, backend: "aws", bucket: "patientpath-test",
        roleArn: "arn:aws:iam::123456789012:role/PatientPathAccess" }, tokens: {
        async issue(g) { return { accessKeyId: "example-key", secretAccessKey: "example-secret",
            sessionToken: "example-token", expiration: g.expiresAt.toISOString() }; },
        async revoke() { attempts++; if (fail) throw new Error("IAM unavailable"); }
    } });
    const { grant } = await service.grantAccess(f.grantor, f.body);
    await assert.rejects(service.revokeAccess(f.grantor, grant.grantId), { status: 503 });
    assert.equal((await prisma.accessGrant.findUnique({ where: { grantId: grant.grantId } })).status, "REVOKED");
    fail = false;
    assert.ok((await service.revokeAccess(f.grantor, grant.grantId)).denySubmittedAt);
    assert.equal(attempts, 2);
    assert.equal(await prisma.auditLog.count({ where: { resourceId: grant.grantId, actionType: "ACCESS_REVOKE" } }), 1);
});

