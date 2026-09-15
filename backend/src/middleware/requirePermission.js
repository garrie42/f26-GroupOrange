const loadUserAccess = require("../auth/loadUserAccess");
const { PERMISSIONS } = require("../auth/permissions");

const knownPermissions = new Set(Object.values(PERMISSIONS));

// Issue #26: Middleware enforcing role checks per route.
//
// Usage:
//     router.post("/", requirePermission(PERMISSIONS.RECORDS_UPLOAD), handler);
//
// Several permissions = the user needs ALL of them.
//
// Contract with authentication: whatever logs the user in (session, JWT, or
// the dev stub for now) only has to set req.user.userId. This middleware looks
// up the role and permissions itself, so it never trusts a role from the client.
//
//   no req.user              -> 401 (not logged in)
//   user no longer exists    -> 401
//   missing a permission     -> 403 (logged in, not allowed)
function requirePermission(...required) {
    // Catch typos when the route file loads, not when a request comes in.
    for (const perm of required) {
        if (!knownPermissions.has(perm)) {
            throw new Error(`requirePermission: unknown permission "${perm}"`);
        }
    }

    return async (req, res, next) => {
        if (!req.user || !req.user.userId) {
            return res.status(401).json({
                status: "error",
                message: "Authentication required."
            });
        }

        const access = await loadUserAccess(req.user.userId);

        if (!access) {
            return res.status(401).json({
                status: "error",
                message: "Authentication required."
            });
        }

        const missing = required.filter((perm) => !access.permissions.has(perm));

        if (missing.length > 0) {
            // TODO: write an audit log row once audit_action_type has an
            // ACCESS_DENIED value (needs a small migration).
            console.warn(
                `RBAC denied: ${access.email} (${access.role}) ${req.method} ${req.originalUrl} missing ${missing.join(", ")}`
            );

            return res.status(403).json({
                status: "error",
                message: "You do not have permission to perform this action."
            });
        }

        // Downstream handlers can use req.user.role, req.user.orgId, etc.
        // for "own only" filtering.
        req.user = access;
        return next();
    };
}

module.exports = requirePermission;