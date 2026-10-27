const express = require("express");
const { PERMISSIONS: P } = require("../auth/permissions");
const requirePermission = require("../middleware/requirePermission");
const { getAccessService: getService } = require("../access/service");

const router = express.Router();
router.use((req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
router.post("/grant", requirePermission(P.CONSENT_GRANT), async (req, res) => {
    res.status(201).json({ consent: await getService().grantConsent(req.user, req.body, req.ip) });
});
router.post("/:consentId/revoke", requirePermission(P.CONSENT_REVOKE), async (req, res) => {
    const result = await getService().revokeConsent(req.user, req.params.consentId, req.ip);
    res.status(result.awsPendingPropagation ? 202 : 200).json(result);
});
module.exports = router;
