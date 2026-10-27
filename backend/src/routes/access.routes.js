const express = require("express");
const { PERMISSIONS: P } = require("../auth/permissions");
const requirePermission = require("../middleware/requirePermission");
const { getAccessService: getService } = require("../access/service");

const router = express.Router();
router.use((req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
router.post("/grant", requirePermission(P.ACCESS_GRANT), async (req, res) => {
    res.status(201).json(await getService().grantAccess(req.user, req.body, req.ip));
});
router.post("/:grantId/revoke", requirePermission(P.ACCESS_REVOKE), async (req, res) => {
    const grant = await getService().revokeAccess(req.user, req.params.grantId, req.ip);
    const awsPendingPropagation = grant.backend === "aws" && grant.expiresAt > new Date();
    res.status(awsPendingPropagation ? 202 : 200).json({ grant, awsPendingPropagation });
});
router.get("/:grantId/records/:recordId", requirePermission(P.RECORDS_READ), async (req, res) => {
    const token = /^Bearer ([A-Za-z0-9_-]+)$/i.exec(req.get("authorization") || "")?.[1];
    const data = await getService().readRecord(req.user, req.params.grantId, req.params.recordId, token, req.ip);
    res.set({ "Content-Type": "application/octet-stream", "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "attachment" }).send(data);
});
module.exports = router;
