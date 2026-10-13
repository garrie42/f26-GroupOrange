const express = require("express");

const prisma = require("../lib/prisma");
const requirePermission = require("../middleware/requirePermission");
const { PERMISSIONS } = require("../auth/permissions");

const router = express.Router();

router.post(
    "/",
    requirePermission(PERMISSIONS.REFERRALS_CREATE),
    async (req, res) => {
        const { patientId, recProviderId, recordIds } = req.body;

        if (!patientId || !recProviderId) {
            return res.status(400).json({
                error: "patientId and recProviderId are required"
            });
        }

        if (recordIds !== undefined && !Array.isArray(recordIds)) {
            return res.status(400).json({
                error: "recordIds must be an array"
            });
        }

        const refProviderId = req.user.userId;

        const referral = await prisma.referral.create({
            data: {
                patientId,
                refProviderId,
                recProviderId,
                records: {
                    create: Array.isArray(recordIds)
                        ? recordIds.map((recordId) => ({
                            recordId
                        }))
                        : []
                }
            },
            include: {
                records: true
            }
        });
        return res.status(201).json({
            message: "Referral created successfully",
            referral
        });
    }
);

module.exports = router;