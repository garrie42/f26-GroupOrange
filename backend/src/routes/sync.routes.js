const express = require("express");
const prisma = require("../lib/prisma");
const requirePermission = require("../middleware/requirePermission");
const { PERMISSIONS } = require("../auth/permissions");

const router = express.Router();

// Returns the newest change time across everything this user can see, so the
// frontend sync indicator can compare it with the last value it loaded.
router.get(
    "/status",
    requirePermission(PERMISSIONS.REFERRALS_READ),
    async (req, res) => {
        const userId = req.user.userId;

        // Same visibility rule the referral and alert endpoints use.
        const myReferrals = {
            OR: [
                { refProviderId: userId },
                { recProviderId: userId },
                { patient: { is: { userId } } }
            ]
        };

        const [referrals, alerts, grants] = await Promise.all([
            // lastActivityAt updates on every referral change (status, records).
            prisma.referral.aggregate({
                where: myReferrals,
                _max: { lastActivityAt: true }
            }),
            // New stale/escalated alerts are changes the dashboard should pick up.
            prisma.referralAlert.aggregate({
                where: { referral: { is: myReferrals } },
                _max: { firedAt: true }
            }),
            // Granting or revoking access changes which records can be cached.
            prisma.accessGrant.aggregate({
                where: { OR: [{ grantedBy: userId }, { recipientId: userId }] },
                _max: { createdAt: true, revokedAt: true }
            })
        ]);

        const times = [
            referrals._max.lastActivityAt,
            alerts._max.firedAt,
            grants._max.createdAt,
            grants._max.revokedAt
        ].filter(Boolean);

        const lastChangedAt = times.length
            ? new Date(Math.max(...times.map((t) => t.getTime())))
            : null;

        // Polling must always reach the server, never a cached copy.
        res.set("Cache-Control", "no-store");

        return res.json({
            serverTime: new Date(),
            lastChangedAt
        });
    }
);

module.exports = router;