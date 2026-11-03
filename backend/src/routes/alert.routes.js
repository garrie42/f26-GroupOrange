const express = require("express");
const prisma = require("../lib/prisma");
const requirePermission = require("../middleware/requirePermission");
const { PERMISSIONS } = require("../auth/permissions");

const router = express.Router();

// Returns active alerts for referrals associated with the current user.
router.get(
    "/",
    requirePermission(PERMISSIONS.REFERRALS_READ),
    async (req, res) => {
        const userId = req.user.userId;

        const alerts = await prisma.referralAlert.findMany({
            where: {
                referral: {
                    is: {
                        OR: [
                            { refProviderId: userId },
                            { recProviderId: userId },
                            { patient: { is: { userId } } }
                        ]
                    }
                }
            },
            select: {
                alertId: true,
                alertType: true,
                firedAt: true,
                referral: {
                    select: {
                        referralId: true,
                        status: true,
                        lastActivityAt: true
                    }
                }
            },
            orderBy: {
                firedAt: "desc"
            }
        });

        const activeAlerts = alerts.filter(
            (alert) => alert.firedAt >= alert.referral.lastActivityAt
        );

        return res.json({ alerts: activeAlerts });
    }
);

module.exports = router;