const express = require("express");

const prisma = require("../lib/prisma");
const requirePermission = require("../middleware/requirePermission");
const { PERMISSIONS } = require("../auth/permissions");
const { validateTransition } = require("../utils/referralStatus");
const { broadcastReferralStatusChange } = require("../websocket");
const { logAuditEvent } = require("../utils/auditLog");

const router = express.Router();

// List only referrals the current user is associated with.
router.get(
    "/",
    requirePermission(PERMISSIONS.REFERRALS_READ),
    async (req, res) => {
        const referrals = await prisma.referral.findMany({
            where: {
                OR: [
                    { refProviderId: req.user.userId },
                    { recProviderId: req.user.userId },
                    { patient: { is: { userId: req.user.userId } } }
                ]
            },
            select: {
                referralId: true,
                status: true,
                createdAt: true,
                refProviderId: true,
                recProviderId: true,
                patient: {
                    select: { firstName: true }
                },
                refProvider: {
                    select: { name: true }
                },
                recProvider: {
                    select: { name: true }
                },
                statusHistory: {
                    orderBy: [
                        { changedAt: "asc" },
                        { historyId: "asc" }
                    ],
                    select: {
                        historyId: true,
                        oldStatus: true,
                        newStatus: true,
                        changedAt: true
                    }
                }
            },
            orderBy: { createdAt: "desc" }
        });

        // Status moves (review, accept, complete) are the receiving
        // specialist's actions. The UI shows the button only when this is true.
        return res.json({
            referrals: referrals.map((referral) => ({
                ...referral,
                canUpdateStatus: referral.recProviderId === req.user.userId
            }))
        });
    }
);

// Patients and receiving providers for the new-referral form.
router.get(
    "/form-options",
    requirePermission(PERMISSIONS.REFERRALS_CREATE),
    async (req, res) => {
        const [patients, providers] = await Promise.all([
            prisma.patient.findMany({
                select: { patientId: true, firstName: true, dob: true },
                orderBy: { firstName: "asc" }
            }),
            prisma.user.findMany({
                where: {
                    role: { is: { roleName: "PROVIDER" } },
                    userId: { not: req.user.userId }
                },
                select: {
                    userId: true,
                    name: true,
                    organization: { select: { name: true, type: true } }
                },
                orderBy: { name: "asc" }
            })
        ]);

        return res.json({ patients, providers });
    }
);

// Referrals flagged by the automation job (#65) that still need attention.
router.get(
    "/alerts",
    requirePermission(PERMISSIONS.REFERRALS_MONITOR),
    async (req, res) => {
        const flagged = await prisma.referral.findMany({
            where: {
                status: { in: ["PENDING", "IN_REVIEW"] },
                alerts: { some: {} }
            },
            select: {
                referralId: true,
                status: true,
                createdAt: true,
                lastActivityAt: true,
                patient: { select: { firstName: true } },
                refProvider: { select: { name: true } },
                recProvider: { select: { name: true } },
                alerts: {
                    select: { alertType: true, firedAt: true },
                    orderBy: { firedAt: "asc" }
                }
            },
            orderBy: { lastActivityAt: "asc" }
        });

        // An alert is still current only if nothing happened after it fired
        // (see the ReferralAlert comment in schema.prisma).
        const referrals = flagged
            .map((referral) => ({
                ...referral,
                alerts: referral.alerts.filter(
                    (alert) => alert.firedAt >= referral.lastActivityAt
                )
            }))
            .filter((referral) => referral.alerts.length > 0);

        return res.json({ referrals });
    }
);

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

        const referral = await prisma.$transaction(async (tx) => {
            const created = await tx.referral.create({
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
                    },
                    // Starting point of the status timeline (no old status).
                    statusHistory: {
                        create: {
                            changedBy: refProviderId,
                            newStatus: "PENDING"
                        }
                    }
                },
                include: {
                    records: true
                }
            });

            await logAuditEvent(tx, req.user, "REFERRAL_CREATE", created.referralId, req.ip);

            return created;
        });

        return res.status(201).json({
            message: "Referral created successfully",
            referral
        });
    }
);

// Get the current status of a specific referral.
router.get(
    "/:referralId/status",
    requirePermission(PERMISSIONS.REFERRALS_READ),
    async (req, res) => {
        const { referralId } = req.params;

        const referral = await prisma.referral.findFirst({
            where: {
                referralId,
                OR: [
                    { refProviderId: req.user.userId },
                    { recProviderId: req.user.userId },
                    { patient: { is: { userId: req.user.userId } } }
                ]
            },
            select: {
                referralId: true,
                status: true
            }
        });

        if (!referral) {
            return res.status(404).json({
                error: "Referral not found"
            });
        }

        return res.status(200).json({
            referralId: referral.referralId,
            status: referral.status
        });
    }
);

// Update a referral's status.
router.patch(
    "/:referralId/status",
    requirePermission(PERMISSIONS.REFERRALS_UPDATE_STATUS),
    async (req, res) => {
        const { referralId } = req.params;
        const { status } = req.body;

        if (typeof status !== "string" || !status) {
            return res.status(400).json({
                error: "A new referral status is required"
            });
        }

        const referral = await prisma.referral.findUnique({
            where: { referralId }
        });

        if (!referral) {
            return res.status(404).json({
                error: "Referral not found"
            });
        }

        // Only the receiving specialist moves a referral forward.
        if (referral.recProviderId !== req.user.userId) {
            return res.status(403).json({
                error: "Only the receiving provider can update this referral's status"
            });
        }

        validateTransition(referral.status, status);

        const updatedReferral = await prisma.$transaction(async (tx) => {
            // Only update if the status is still what we validated.
            const result = await tx.referral.updateMany({
                where: {
                    referralId,
                    status: referral.status
                },
                data: {
                    status
                }
            });

            if (result.count !== 1) {
                const error = new Error(
                    "Referral status changed. Please try again."
                );
                error.status = 409;
                throw error;
            }

            // Record the status change in the referral's history.
            await tx.referralStatusHistory.create({
                data: {
                    referralId,
                    changedBy: req.user.userId,
                    oldStatus: referral.status,
                    newStatus: status
                }
            });

            await logAuditEvent(tx, req.user, "REFERRAL_STATUS_CHANGE", referralId, req.ip);

            return tx.referral.findUnique({
                where: { referralId }
            });
        });

        // Notify authorized clients after the database update succeeds.
        const wss = req.app.get("wss");

        try {
            await broadcastReferralStatusChange(
                wss,
                updatedReferral.referralId,
                updatedReferral.status
            );
        } catch (error) {
            console.error("Failed to broadcast referral status change:", error);
        }

        return res.status(200).json({
            message: "Referral status updated successfully",
            referral: updatedReferral
        });
    }
);

module.exports = router;
