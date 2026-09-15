const prisma = require("../lib/prisma");

// Looks up a user's role and permissions fresh from the database.
// Called on every protected request, so a role or permission change
// takes effect on the user's very next request.
//
// Returns null if the user doesn't exist.
async function loadUserAccess(userId) {
    const user = await prisma.user.findUnique({
        where: { userId },
        select: {
            userId: true,
            email: true,
            name: true,
            orgId: true,
            role: {
                select: {
                    roleName: true,
                    rolePermissions: {
                        select: { permission: { select: { permissionName: true } } }
                    }
                }
            }
        }
    });

    if (!user) {
        return null;
    }

    return {
        userId: user.userId,
        email: user.email,
        name: user.name,
        orgId: user.orgId,
        role: user.role.roleName,
        permissions: new Set(
            user.role.rolePermissions.map((rp) => rp.permission.permissionName)
        )
    };
}

module.exports = loadUserAccess;