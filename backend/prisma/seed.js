// PatientPath seed script
// Run from the backend folder:  npm run seed
// Safe to run any number of times.
//
// Part 1 (all environments): roles, permissions, and which role gets which
//   permission, copied from src/auth/permissions.js. That file is the source
//   of truth. The database is made to match it exactly, so removing a
//   permission there removes it here on the next seed.
//
// Part 2 (development only): a test organization and one test user per role.

const bcrypt = require("bcryptjs");
const prisma = require("../src/lib/prisma");
const {
    ROLES,
    ROLE_DESCRIPTIONS,
    PERMISSIONS,
    ROLE_PERMISSIONS
} = require("../src/auth/permissions");

async function seedRbac() {
    const permissionNames = Object.values(PERMISSIONS);

    await prisma.$transaction(async (tx) => {
        // Roles
        for (const roleName of Object.values(ROLES)) {
            await tx.role.upsert({
                where: { roleName },
                update: { description: ROLE_DESCRIPTIONS[roleName] },
                create: { roleName, description: ROLE_DESCRIPTIONS[roleName] }
            });
        }

        // Permissions ("resource:action" -> resource + action columns)
        for (const permissionName of permissionNames) {
            const [resource, action] = permissionName.split(":");
            await tx.permission.upsert({
                where: { permissionName },
                update: { resource, action },
                create: { permissionName, resource, action }
            });
        }

        // Remove permissions that were deleted from permissions.js.
        // role_permission rows cascade automatically.
        await tx.permission.deleteMany({
            where: { permissionName: { notIn: permissionNames } }
        });

        // Role -> permission links: replace each role's set with the current map.
        for (const [roleName, perms] of Object.entries(ROLE_PERMISSIONS)) {
            const role = await tx.role.findUniqueOrThrow({ where: { roleName } });
            const permRows = await tx.permission.findMany({
                where: { permissionName: { in: perms } },
                select: { permissionId: true }
            });

            await tx.rolePermission.deleteMany({ where: { roleId: role.roleId } });
            await tx.rolePermission.createMany({
                data: permRows.map((p) => ({ roleId: role.roleId, permissionId: p.permissionId }))
            });
        }
    });

    console.log(`RBAC seeded: ${Object.keys(ROLES).length} roles, ${permissionNames.length} permissions.`);
}

// ---------------------------------------------------------------------------
// Development test data
// ---------------------------------------------------------------------------

const DEV_ORG_ID = "00000000-0000-4000-8000-000000000001";
const SPECIALIST_ORG_ID = "00000000-0000-4000-8000-000000000002";
const DEV_PASSWORD = "DevPassword123!";

const DEV_USERS = [
    { email: "test.provider@patientpath.dev", name: "Test Provider", role: ROLES.PROVIDER },
    { email: "test.specialist@patientpath.dev", name: "Test Specialist", role: ROLES.PROVIDER, orgId: SPECIALIST_ORG_ID },
    { email: "test.adminstaff@patientpath.dev", name: "Test Admin Staff", role: ROLES.ADMIN_STAFF },
    { email: "test.patient@patientpath.dev", name: "Test Patient", role: ROLES.PATIENT },
    { email: "test.sysadmin@patientpath.dev", name: "Test System Admin", role: ROLES.SYSTEM_ADMIN }
];

async function seedDevData() {
    const org = await prisma.organization.upsert({
        where: { orgId: DEV_ORG_ID },
        update: {},
        create: { orgId: DEV_ORG_ID, name: "PatientPath Dev Clinic", type: "Private Practice" }
    });

    // NEW: the specialist's clinic, so demo referrals go practice-to-practice.
    await prisma.organization.upsert({
        where: { orgId: SPECIALIST_ORG_ID },
        update: {},
        create: { orgId: SPECIALIST_ORG_ID, name: "Bayside Cardiology", type: "Specialty Clinic" }
    });

    const passwordHash = await bcrypt.hash(DEV_PASSWORD, 12);

    for (const devUser of DEV_USERS) {
        const role = await prisma.role.findUniqueOrThrow({ where: { roleName: devUser.role } });

        const user = await prisma.user.upsert({
            where: { email: devUser.email },
            update: { roleId: role.roleId, passwordHash },
            create: {
                email: devUser.email,
                name: devUser.name,
                passwordHash,
                orgId: devUser.orgId ?? org.orgId, // CHANGED: specialist uses its own org
                roleId: role.roleId
            }
        });

        // A patient login needs a matching patients row for "own records" lookups.
        if (devUser.role === ROLES.PATIENT) {
            await prisma.patient.upsert({
                where: { userId: user.userId },
                update: {},
                create: { userId: user.userId, firstName: "Test", dob: new Date("1990-01-01") }
            });
        }
    }

    console.log(`Dev users seeded (password for all: ${DEV_PASSWORD}):`);
    for (const devUser of DEV_USERS) {
        console.log(`  ${devUser.role.padEnd(12)} ${devUser.email}`);
    }
}

async function main() {
    await seedRbac();

    if (process.env.NODE_ENV !== "production") {
        await seedDevData();
    }
}

main()
    .catch((err) => {
        console.error(err);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());