// RBAC check: confirms the database matches src/auth/permissions.js and that
// the running server enforces permissions for every role.
//
// 1. Start the server in one terminal:   npm start
// 2. Run this in another:                npm run check:rbac
//
// Needs DEV_AUTH_ENABLED=true in .env (uses the x-dev-user header).

require("dotenv/config");

const prisma = require("../src/lib/prisma");
const loadUserAccess = require("../src/auth/loadUserAccess");
const { ROLES, ROLE_PERMISSIONS } = require("../src/auth/permissions");

const BASE_URL = `http://localhost:${process.env.PORT || 3000}`;

const DEV_USERS = {
    PROVIDER: "test.provider@patientpath.dev",
    ADMIN_STAFF: "test.adminstaff@patientpath.dev",
    PATIENT: "test.patient@patientpath.dev",
    SYSTEM_ADMIN: "test.sysadmin@patientpath.dev"
};

let failures = 0;

function check(label, ok, detail = "") {
    console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
    if (!ok) failures++;
}

async function checkDatabase() {
    console.log("\nDatabase matches permissions.js");

    for (const roleName of Object.values(ROLES)) {
        const user = await prisma.user.findUnique({ where: { email: DEV_USERS[roleName] } });
        if (!user) {
            check(roleName, false, "dev user missing, run npm run seed");
            continue;
        }

        const access = await loadUserAccess(user.userId);
        const expected = [...ROLE_PERMISSIONS[roleName]].sort().join(",");
        const actual = [...access.permissions].sort().join(",");
        check(`${roleName} has exactly its ${ROLE_PERMISSIONS[roleName].length} permissions`, expected === actual);
    }
}

async function uploadAs(email) {
    const form = new FormData();
    form.append("file", new Blob(["%PDF-1.4 rbac check"], { type: "application/pdf" }), "check.pdf");

    const headers = email ? { "x-dev-user": email } : {};
    const res = await fetch(`${BASE_URL}/api/upload`, { method: "POST", headers, body: form });
    return res.status;
}

async function checkHttp() {
    console.log(`\nServer enforces permissions (${BASE_URL})`);

    try {
        await fetch(`${BASE_URL}/api/health`);
    } catch {
        check("server reachable", false, "start it with npm start in another terminal");
        return;
    }

    // POST /api/upload requires records:upload
    check("no login -> upload 401", (await uploadAs(null)) === 401);
    for (const roleName of Object.values(ROLES)) {
        const expected = ROLE_PERMISSIONS[roleName].includes("records:upload") ? 200 : 403;
        const status = await uploadAs(DEV_USERS[roleName]);
        check(`${roleName} -> upload ${expected}`, status === expected, `got ${status}`);
    }

    // GET /api/me returns the role for the frontend nav
    for (const roleName of [ROLES.PROVIDER, ROLES.PATIENT]) {
        const res = await fetch(`${BASE_URL}/api/me`, { headers: { "x-dev-user": DEV_USERS[roleName] } });
        const body = await res.json();
        check(`/api/me reports ${roleName}`, res.status === 200 && body.user?.role === roleName);
    }
}

async function main() {
    await checkDatabase();
    await checkHttp();

    console.log(failures === 0 ? "\nAll RBAC checks passed.\n" : `\n${failures} check(s) failed.\n`);
    process.exitCode = failures === 0 ? 0 : 1;
}

main().finally(() => prisma.$disconnect());