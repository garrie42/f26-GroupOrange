// Recent records check (issue #57): confirms GET /api/records/recent lists only
// records the user opened and can still read, newest first, with safe caching.
//
// 1. Start the server in one terminal:   npm start
// 2. Run this in another:                npm run check:recent
//
// Needs the dev data from `npm run seed` and DEV_AUTH_ENABLED=true in .env
// (uses the x-dev-user header). Creates a test referral, consent, grant and two
// records, fakes the specialist opening them, and deletes everything when done.
// The RECORD_ACCESS audit rows it writes stay, because that table is append-only.

require("dotenv/config");

const prisma = require("../src/lib/prisma");

const BASE_URL = `http://localhost:${process.env.PORT || 3000}`;
const HOUR = 60 * 60 * 1000;

const DEV_USERS = {
    PROVIDER: "test.provider@patientpath.dev",
    SPECIALIST: "test.specialist@patientpath.dev",
    ADMIN_STAFF: "test.adminstaff@patientpath.dev",
    PATIENT: "test.patient@patientpath.dev",
    SYSTEM_ADMIN: "test.sysadmin@patientpath.dev"
};

let failures = 0;
const created = { referralId: null, consentId: null, grantId: null, recordIds: [] };

function check(label, ok, detail = "") {
    console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
    if (!ok) failures++;
}

async function getRecent(email, extraHeaders = {}) {
    const headers = { ...(email ? { "x-dev-user": email } : {}), ...extraHeaders };
    const res = await fetch(`${BASE_URL}/api/records/recent`, { headers });
    const body = res.status === 304 ? null : await res.json().catch(() => null);
    return { status: res.status, cacheControl: res.headers.get("cache-control"), etag: res.headers.get("etag"), body };
}

async function ourRecords(email) {
    const { body } = await getRecent(email);
    return (body?.records || []).filter((r) => created.recordIds.includes(r.recordId));
}

async function checkAccess() {
    console.log("\nWho can call it");

    const anon = await getRecent(null);
    check("no user gets 401", anon.status === 401, `got ${anon.status}`);

    for (const role of ["PROVIDER", "PATIENT"]) {
        const res = await getRecent(DEV_USERS[role]);
        check(`${role} gets 200`, res.status === 200, `got ${res.status}`);
    }

    for (const role of ["ADMIN_STAFF", "SYSTEM_ADMIN"]) {
        const res = await getRecent(DEV_USERS[role]);
        check(`${role} gets 403 (no records:read)`, res.status === 403, `got ${res.status}`);
    }
}

async function setUp() {
    const provider = await prisma.user.findUnique({ where: { email: DEV_USERS.PROVIDER } });
    const specialist = await prisma.user.findUnique({ where: { email: DEV_USERS.SPECIALIST } });
    const patient = await prisma.patient.findFirst({ where: { user: { email: DEV_USERS.PATIENT } } });
    if (!provider || !specialist || !patient) return null;

    const stamp = Date.now();
    const referral = await prisma.referral.create({
        data: { patientId: patient.patientId, refProviderId: provider.userId, recProviderId: specialist.userId }
    });
    created.referralId = referral.referralId;

    const records = [];
    for (const name of ["a", "b"]) {
        const record = await prisma.record.create({
            data: { patientId: patient.patientId, uploadedBy: provider.userId, fileType: "application/pdf",
                storageKey: `check-recent/${stamp}-${name}`, storageBackend: "local" }
        });
        created.recordIds.push(record.recordId);
        records.push(record);
    }

    const consent = await prisma.consent.create({
        data: { patientId: patient.patientId, referralId: referral.referralId, grantedBy: patient.userId }
    });
    created.consentId = consent.consentId;

    const grant = await prisma.accessGrant.create({
        data: {
            referralId: referral.referralId, consentId: consent.consentId, grantedBy: provider.userId,
            recipientId: specialist.userId, status: "ACTIVE", backend: "local",
            sessionName: `check-recent-${stamp}`, expiresAt: new Date(stamp + HOUR),
            records: { create: records.map((r) => ({ recordId: r.recordId, storageKey: r.storageKey })) }
        }
    });
    created.grantId = grant.grantId;

    // Fake the specialist's opens: record A twice, then record B most recently.
    const opens = [[records[0], 3], [records[0], 2], [records[1], 1]];
    for (const [record, minutesAgo] of opens) {
        await prisma.auditLog.create({
            data: { userId: specialist.userId, actionType: "RECORD_ACCESS", resourceId: record.recordId,
                timestamp: new Date(stamp - minutesAgo * 60 * 1000) }
        });
    }
    return { records, stamp };
}

async function checkList({ records, stamp }) {
    console.log("\nWhat it lists");

    const list = await ourRecords(DEV_USERS.SPECIALIST);
    check("specialist sees both opened records", list.length === 2, `got ${list.length}`);
    check("newest open first", list[0]?.recordId === records[1].recordId && list[1]?.recordId === records[0].recordId);
    check("record opened twice is listed once, with its latest open",
        list[1] && Date.parse(list[1].lastAccessedAt) === stamp - 2 * 60 * 1000);
    check("includes grantId and grantExpiresAt for the frontend cache",
        list[0]?.grantId === created.grantId && Date.parse(list[0]?.grantExpiresAt) === stamp + HOUR);
    check("includes the patient's first name", typeof list[0]?.patient?.firstName === "string");
    check("does not expose storage keys", list.every((r) => !("storageKey" in r)));

    const other = await ourRecords(DEV_USERS.PROVIDER);
    check("another provider does not see the specialist's opens", other.length === 0, `got ${other.length}`);
}

async function checkCaching() {
    console.log("\nCaching");

    const first = await getRecent(DEV_USERS.SPECIALIST);
    check("Cache-Control is private, no-cache", first.cacheControl === "private, no-cache", `got ${first.cacheControl}`);
    check("sends an ETag", Boolean(first.etag));

        // Node's fetch adds "Cache-Control: no-cache" to any request that sets
    // If-None-Match itself, which tells Express to skip the 304. Sending our own
    // Cache-Control (what a browser sends when it revalidates) stops that.
    const again = await getRecent(DEV_USERS.SPECIALIST, { "If-None-Match": first.etag, "Cache-Control": "max-age=0" });
    check("unchanged list returns 304", again.status === 304, `got ${again.status}`);
}

async function checkAccessLoss() {
    console.log("\nDrops records when access ends");

    await prisma.accessGrant.update({ where: { grantId: created.grantId }, data: { status: "REVOKED", revokedAt: new Date() } });
    check("revoked grant removes the records", (await ourRecords(DEV_USERS.SPECIALIST)).length === 0);
    await prisma.accessGrant.update({ where: { grantId: created.grantId }, data: { status: "ACTIVE", revokedAt: null } });

    await prisma.consent.update({ where: { consentId: created.consentId }, data: { isActive: false, revokedAt: new Date() } });
    check("revoked consent removes the records", (await ourRecords(DEV_USERS.SPECIALIST)).length === 0);
    await prisma.consent.update({ where: { consentId: created.consentId }, data: { isActive: true, revokedAt: null } });

    await prisma.accessGrant.update({ where: { grantId: created.grantId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    check("expired grant removes the records", (await ourRecords(DEV_USERS.SPECIALIST)).length === 0);
}

async function cleanUp() {
    if (created.grantId) {
        await prisma.accessGrantRecord.deleteMany({ where: { grantId: created.grantId } });
        await prisma.accessGrant.delete({ where: { grantId: created.grantId } });
    }
    if (created.consentId) await prisma.consent.delete({ where: { consentId: created.consentId } });
    if (created.recordIds.length) await prisma.record.deleteMany({ where: { recordId: { in: created.recordIds } } });
    if (created.referralId) await prisma.referral.delete({ where: { referralId: created.referralId } });
}

async function main() {
    try {
        await checkAccess();
        const data = await setUp();
        if (!data) {
            check("dev users exist", false, "run npm run seed");
        } else {
            await checkList(data);
            await checkCaching();
            await checkAccessLoss();
        }
    } catch (err) {
        if (err.cause && err.cause.code === "ECONNREFUSED") {
            console.error(`\nCould not reach ${BASE_URL}. Start the server first: npm start`);
            process.exitCode = 1;
            return;
        }
        throw err;
    } finally {
        await cleanUp();
    }

    console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
    if (failures > 0) process.exitCode = 1;
}

main()
    .catch((err) => {
        console.error(err);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());