const express = require("express");
const prisma = require("../lib/prisma");
const { PERMISSIONS: P } = require("../auth/permissions");
const requirePermission = require("../middleware/requirePermission");
const { getAccessService: getService } = require("../access/service");

const router = express.Router();
router.use((req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
// The signed-in patient's referrals and their consent history (#42).
// Each referral shows who receives it; consents are newest-first with
// active ones on top, and revoked ones kept as history.
router.get("/", requirePermission(P.CONSENT_GRANT), async (req, res) => {
    const patient = await prisma.patient.findUnique({
        where: { userId: req.user.userId },
        select: { patientId: true }
    });

    if (!patient) {
        return res.json({ referrals: [], consents: [] });
    }

    const [referrals, consents] = await Promise.all([
        prisma.referral.findMany({
            where: { patientId: patient.patientId },
            select: {
                referralId: true,
                status: true,
                createdAt: true,
                recProvider: {
                    select: {
                        name: true,
                        organization: { select: { name: true, type: true } }
                    }
                }
            },
            orderBy: { createdAt: "desc" }
        }),
        prisma.consent.findMany({
            where: { patientId: patient.patientId, grantedBy: req.user.userId },
            select: {
                consentId: true,
                referralId: true,
                isActive: true,
                grantedAt: true,
                revokedAt: true
            },
            orderBy: [{ isActive: "desc" }, { grantedAt: "desc" }]
        })
    ]);

    return res.json({ referrals, consents });
});
router.post("/grant", requirePermission(P.CONSENT_GRANT), async (req, res) => {
    res.status(201).json({ consent: await getService().grantConsent(req.user, req.body, req.ip) });
});
router.post("/:consentId/revoke", requirePermission(P.CONSENT_REVOKE), async (req, res) => {
    const result = await getService().revokeConsent(req.user, req.params.consentId, req.ip);
    res.status(result.awsPendingPropagation ? 202 : 200).json(result);
});
module.exports = router;
