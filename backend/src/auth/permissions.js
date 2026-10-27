// PatientPath RBAC — single source of truth for roles and permissions.
// Issue #25: Define the four roles and their permissions.
//
// The seed script writes this into the roles / permissions / role_permission
// tables, and routes reference PERMISSIONS.* instead of typing strings, so a
// typo becomes a crash on startup instead of a silent security hole.
//
// Design decisions (agreed Sept 2026):
// - Four roles, matching the CS 410 deck. PCPs and Specialists are both
//   PROVIDER. Who referred vs. who received is stored on each referral
//   (refProviderId / recProviderId), not in the role.
// - Routes check permissions, never role names. Changing what a role can do
//   is a data change (re-run the seed), not a code change.
// - Some grants are "own only" (a patient reading their own records). The
//   permission lets them reach the endpoint; the endpoint itself must still
//   filter to rows they own. Those are marked OWN ONLY below.

const ROLES = Object.freeze({
    PROVIDER: "PROVIDER",
    ADMIN_STAFF: "ADMIN_STAFF",
    PATIENT: "PATIENT",
    SYSTEM_ADMIN: "SYSTEM_ADMIN"
});

const ROLE_DESCRIPTIONS = Object.freeze({
    PROVIDER: "PCPs and Specialists. Upload records, create and work referrals, share access.",
    ADMIN_STAFF: "Monitors referral workflows and record completeness. No clinical record content.",
    PATIENT: "Views their own records and referral status. Controls consent.",
    SYSTEM_ADMIN: "Manages users and roles, reviews audit logs. No clinical record content."
});

// name: "resource:action" — stored in permissions.permission_name
const PERMISSIONS = Object.freeze({
    RECORDS_UPLOAD: "records:upload",
    RECORDS_READ: "records:read",
    RECORDS_READ_METADATA: "records:read_metadata",
    REFERRALS_CREATE: "referrals:create",
    REFERRALS_READ: "referrals:read",
    REFERRALS_UPDATE_STATUS: "referrals:update_status",
    REFERRALS_MONITOR: "referrals:monitor",
    CONSENT_GRANT: "consent:grant",
    CONSENT_REVOKE: "consent:revoke",
    ACCESS_GRANT: "access:grant",
    ACCESS_REVOKE: "access:revoke",
    AUDIT_LOGS_READ: "audit_logs:read",
    USERS_MANAGE: "users:manage",
    ROLES_MANAGE: "roles:manage"
});

const P = PERMISSIONS;

const ROLE_PERMISSIONS = Object.freeze({
    PROVIDER: [
        P.RECORDS_UPLOAD,
        P.RECORDS_READ,
        P.RECORDS_READ_METADATA,
        P.REFERRALS_CREATE,
        P.REFERRALS_READ,
        P.REFERRALS_UPDATE_STATUS,
        P.ACCESS_GRANT,
        P.ACCESS_REVOKE
    ],
    ADMIN_STAFF: [
        P.RECORDS_READ_METADATA,
        P.REFERRALS_READ,
        P.REFERRALS_UPDATE_STATUS,
        P.REFERRALS_MONITOR
    ],
    PATIENT: [
        P.RECORDS_READ,          // OWN ONLY
        P.RECORDS_READ_METADATA, // OWN ONLY
        P.REFERRALS_READ,        // OWN ONLY
        P.CONSENT_GRANT,
        P.CONSENT_REVOKE
    ],
    SYSTEM_ADMIN: [
        P.AUDIT_LOGS_READ,
        P.USERS_MANAGE,
        P.ROLES_MANAGE
    ]
});

// Fail fast if a role references a permission that isn't defined above.
const allPermissionNames = new Set(Object.values(PERMISSIONS));
for (const [role, perms] of Object.entries(ROLE_PERMISSIONS)) {
    for (const perm of perms) {
        if (!allPermissionNames.has(perm)) {
            throw new Error(`ROLE_PERMISSIONS.${role} references unknown permission "${perm}"`);
        }
    }
}

module.exports = { ROLES, ROLE_DESCRIPTIONS, PERMISSIONS, ROLE_PERMISSIONS };