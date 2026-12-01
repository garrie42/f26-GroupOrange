// Confirms that the database permissions and HTTP route checks match.
//
// Start the backend first:
//     npm start
//
// Then run in a separate terminal:
//     npm run check:rbac
//
// Requires the seeded development accounts, DEV_AUTH_ENABLED=true,
// and ACCESS_BACKEND=local.

require("dotenv/config");

const prisma = require("../src/lib/prisma");
const loadUserAccess = require("../src/auth/loadUserAccess");
const {
    ROLES,
    ROLE_PERMISSIONS
} = require("../src/auth/permissions");
const { createStorage } = require("../src/access/storage");
const { readConfig } = require("../src/access/tokens");
const {
    createPatientRecordPdf
} = require("../tests/fixtures/patientRecordPdf");

const BASE_URL = `http://localhost:${process.env.PORT || 3000}`;

const DEV_USERS = {
    PROVIDER: "test.provider@patientpath.dev",
    ADMIN_STAFF: "test.adminstaff@patientpath.dev",
    PATIENT: "test.patient@patientpath.dev",
    SYSTEM_ADMIN: "test.sysadmin@patientpath.dev"
};

let failures = 0;

function check(label, ok, detail = "") {
    console.log(
        `  ${ok ? "PASS" : "FAIL"}  ${label}` +
        (detail ? `  (${detail})` : "")
    );

    if (!ok) failures++;
}

async function checkDatabase() {
    console.log("\nDatabase matches permissions.js");

    for (const roleName of Object.values(ROLES)) {
        const user = await prisma.user.findUnique({
            where: {
                email: DEV_USERS[roleName]
            }
        });

        if (!user) {
            check(
                roleName,
                false,
                "Dev user missing; run npm run seed."
            );
            continue;
        }

        const access = await loadUserAccess(user.userId);

        if (!access) {
            check(roleName, false, "User access could not be loaded.");
            continue;
        }

        const expected = [...ROLE_PERMISSIONS[roleName]]
            .sort()
            .join(",");

        const actual = [...access.permissions]
            .sort()
            .join(",");

        check(
            `${roleName} has exactly its ` +
            `${ROLE_PERMISSIONS[roleName].length} permissions`,
            expected === actual
        );
    }
}

async function uploadAs(email, referralId, pdf) {
    const form = new FormData();

    form.append("referralId", referralId);
    form.append(
        "file",
        new Blob([pdf], { type: "application/pdf" }),
        "rbac-check.pdf"
    );

    const response = await fetch(`${BASE_URL}/api/upload`, {
        method: "POST",
        headers: email ? { "x-dev-user": email } : {},
        body: form
    });

    return {
        status: response.status,
        body: await response.json().catch(() => ({}))
    };
}

async function cleanupReferral(referralId, storage) {
    // Find only records attached to the referral created by this run.
    const records = await prisma.record.findMany({
        where: {
            referrals: {
                some: { referralId }
            }
        },
        select: {
            recordId: true,
            storageKey: true,
            storageBackend: true
        }
    });

    for (const record of records) {
        if (record.storageBackend !== "local") {
            throw new Error(
                "The running backend used unexpected storage settings. " +
                "This check requires ACCESS_BACKEND=local."
            );
        }

        if (record.storageKey) {
            await storage.remove(record.storageKey);
        }
    }

    // Deleting this referral cascades its referral-record links,
    // status history, and alerts. Other referrals are untouched.
    await prisma.$transaction([
        prisma.referral.delete({
            where: { referralId }
        }),
        prisma.record.deleteMany({
            where: {
                recordId: {
                    in: records.map((record) => record.recordId)
                }
            }
        })
    ]);

    // Audit entries remain as the history of the test uploads.
}

async function checkHttp() {
    console.log(`\nServer enforces permissions (${BASE_URL})`);

    try {
        const health = await fetch(`${BASE_URL}/api/health`);

        if (!health.ok) {
            check("server reachable", false, `HTTP ${health.status}`);
            return;
        }
    } catch {
        check(
            "server reachable",
            false,
            "Start it with npm start in another terminal."
        );
        return;
    }

    const config = readConfig();

    if (config.backend !== "local") {
        throw new Error(
            "This development check requires ACCESS_BACKEND=local."
        );
    }

    const [provider, patient] = await Promise.all([
        prisma.user.findUnique({
            where: { email: DEV_USERS.PROVIDER }
        }),
        prisma.patient.findFirst({
            where: {
                user: {
                    is: { email: DEV_USERS.PATIENT }
                }
            }
        })
    ]);

    if (!provider || !patient) {
        check(
            "development fixtures available",
            false,
            "Run npm run seed."
        );
        return;
    }

    const pdf = createPatientRecordPdf(patient.firstName);
    const storage = createStorage(config);

    // A temporary referral used only for this permission check.
    const referral = await prisma.referral.create({
        data: {
            patientId: patient.patientId,
            refProviderId: provider.userId,
            recProviderId: provider.userId
        }
    });

    try {
        const anonymous = await uploadAs(
            null,
            referral.referralId,
            pdf
        );

        check(
            "no login -> upload 401",
            anonymous.status === 401,
            `got ${anonymous.status}`
        );

        for (const roleName of Object.values(ROLES)) {
            const expected =
                ROLE_PERMISSIONS[roleName].includes("records:upload")
                    ? 200
                    : 403;

            const result = await uploadAs(
                DEV_USERS[roleName],
                referral.referralId,
                pdf
            );

            check(
                `${roleName} -> upload ${expected}`,
                result.status === expected,
                `got ${result.status}`
            );

            if (expected === 200 && result.status === 200) {
                check(
                    `${roleName} upload passed patient-name validation`,
                    result.body.patientNameMatched === true
                );
            }
        }

        for (const roleName of [ROLES.PROVIDER, ROLES.PATIENT]) {
            const response = await fetch(`${BASE_URL}/api/me`, {
                headers: {
                    "x-dev-user": DEV_USERS[roleName]
                }
            });

            const body = await response.json();

            check(
                `/api/me reports ${roleName}`,
                response.status === 200 &&
                body.user?.role === roleName
            );
        }
    } finally {
        await cleanupReferral(referral.referralId, storage);
    }
}

async function main() {
    if (
        process.env.NODE_ENV === "production" ||
        process.env.DEV_AUTH_ENABLED !== "true"
    ) {
        throw new Error(
            "This check requires development mode and DEV_AUTH_ENABLED=true."
        );
    }

    await checkDatabase();
    await checkHttp();

    console.log(
        failures === 0
            ? "\nAll RBAC checks passed.\n"
            : `\n${failures} check(s) failed.\n`
    );

    process.exitCode = failures === 0 ? 0 : 1;
}

main()
    .catch((error) => {
        console.error("RBAC check failed:", error.message);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());