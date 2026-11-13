// Sync status check (issue #56): confirms GET /api/sync/status answers the
// right roles, is never cached, and moves forward when the user's data changes.
//
// 1. Start the server in one terminal:   npm start
// 2. Run this in another:                npm run check:sync
//
// Needs the dev data from `npm run seed` and DEV_AUTH_ENABLED=true in .env
// (uses the x-dev-user header). Creates one test referral and deletes it when
// done.

require("dotenv/config");

const prisma = require("../src/lib/prisma");

const BASE_URL = `http://localhost:${process.env.PORT || 3000}`;

const DEV_USERS = {
    PROVIDER: "test.provider@patientpath.dev",
    SPECIALIST: "test.specialist@patientpath.dev",
    ADMIN_STAFF: "test.adminstaff@patientpath.dev",
    PATIENT: "test.patient@patientpath.dev",
    SYSTEM_ADMIN: "test.sysadmin@patientpath.dev"
};

let failures = 0;
let createdReferralId = null;

function check(label, ok, detail = "") {
    console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
    if (!ok) failures++;
}

async function getStatus(email) {
    const headers = email ? { "x-dev-user": email } : {};
    const res = await fetch(`${BASE_URL}/api/sync/status`, { headers });
    const body = await res.json().catch(() => null);
    return { status: res.status, cacheControl: res.headers.get("cache-control"), body };
}

async function checkAccess() {
    console.log("\nWho can call it");

    const anon = await getStatus(null);
    check("no user gets 401", anon.status === 401, `got ${anon.status}`);

    for (const role of ["PROVIDER", "ADMIN_STAFF", "PATIENT"]) {
        const res = await getStatus(DEV_USERS[role]);
        check(`${role} gets 200`, res.status === 200, `got ${res.status}`);
    }

    const sysadmin = await getStatus(DEV_USERS.SYSTEM_ADMIN);
    check("SYSTEM_ADMIN gets 403 (no referrals:read)", sysadmin.status === 403, `got ${sysadmin.status}`);
}

async function checkResponse() {
    console.log("\nResponse shape");

    const res = await getStatus(DEV_USERS.PROVIDER);
    check("has a valid serverTime", res.body && !Number.isNaN(Date.parse(res.body.serverTime)));
    check("lastChangedAt is a date or null",
        res.body && (res.body.lastChangedAt === null || !Number.isNaN(Date.parse(res.body.lastChangedAt))));
    check("Cache-Control is no-store", res.cacheControl === "no-store", `got ${res.cacheControl}`);
}

async function checkChangeDetection() {
    console.log("\nPicks up changes");

    const provider = await prisma.user.findUnique({ where: { email: DEV_USERS.PROVIDER } });
    const patient = await prisma.patient.findFirst({ where: { user: { email: DEV_USERS.PATIENT } } });
    if (!provider || !patient) {
        check("dev users exist", false, "run npm run seed");
        return;
    }

    const specialistBefore = (await getStatus(DEV_USERS.SPECIALIST)).body.lastChangedAt;

    const referral = await prisma.referral.create({
        data: { patientId: patient.patientId, refProviderId: provider.userId, recProviderId: provider.userId }
    });
    createdReferralId = referral.referralId;
    const changedAt = referral.lastActivityAt.getTime();

    const providerAfter = (await getStatus(DEV_USERS.PROVIDER)).body.lastChangedAt;
    check("provider's lastChangedAt moves to the new referral",
        providerAfter && Date.parse(providerAfter) >= changedAt);

    const patientAfter = (await getStatus(DEV_USERS.PATIENT)).body.lastChangedAt;
    check("patient on the referral sees the change too",
        patientAfter && Date.parse(patientAfter) >= changedAt);

    const specialistAfter = (await getStatus(DEV_USERS.SPECIALIST)).body.lastChangedAt;
    check("unrelated provider is not affected", specialistAfter === specialistBefore,
        `${specialistBefore} -> ${specialistAfter}`);
}

async function main() {
    try {
        await checkAccess();
        await checkResponse();
        await checkChangeDetection();
    } catch (err) {
        if (err.cause && err.cause.code === "ECONNREFUSED") {
            console.error(`\nCould not reach ${BASE_URL}. Start the server first: npm start`);
            process.exitCode = 1;
            return;
        }
        throw err;
    } finally {
        if (createdReferralId) {
            await prisma.referral.delete({ where: { referralId: createdReferralId } });
        }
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