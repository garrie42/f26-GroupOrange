const express = require("express");
const prisma = require("../lib/prisma");
const requirePermission = require("../middleware/requirePermission");
const { PERMISSIONS } = require("../auth/permissions");
const { notifyReferralChanged } = require("../lib/referralSocket");

const router = express.Router();

// Only return referrals sent or received by the current provider.
router.get(
  "/",
  requirePermission(PERMISSIONS.REFERRALS_READ),
  async (req, res) => {
    const referrals = await prisma.referral.findMany({
      where: {
        OR: [
          { refProviderId: req.user.userId },
          { recProviderId: req.user.userId },
        ],
      },
      select: {
        referralId: true,
        status: true,
        createdAt: true,
        refProviderId: true,
        recProviderId: true,
        statusHistory: {
          orderBy: [
            { changedAt: "asc" },
            { historyId: "asc" },
          ],
          select: {
            historyId: true,
            newStatus: true,
            changedAt: true,
            changedByUser: {
              select: { name: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({
      referrals: referrals.map(({ statusHistory, ...referral }) => ({
        ...referral,
        history: statusHistory.map((event) => ({
          id: event.historyId,
          status: event.newStatus,
          changedAt: event.changedAt,
          changedBy: event.changedByUser.name,
        })),
      })),
    });
  }
);

router.patch(
  "/:referralId/status",
  requirePermission(PERMISSIONS.REFERRALS_UPDATE_STATUS),
  async (req, res) => {
    const { referralId } = req.params;
    const status = req.body?.status;

    const validStatuses = [
      "PENDING",
      "IN_REVIEW",
      "ACCEPTED",
      "COMPLETE",
    ];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid referral status.",
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const referral = await tx.referral.findFirst({
        where: {
          referralId,
          OR: [
            { refProviderId: req.user.userId },
            { recProviderId: req.user.userId },
          ],
        },
      });

      if (!referral) {
        return { outcome: "not_found" };
      }

      if (referral.status === status) {
        return { outcome: "unchanged", referral };
      }

      // Only update if another request has not changed the status.
      const updated = await tx.referral.updateMany({
        where: {
          referralId,
          status: referral.status,
        },
        data: { status },
      });

      if (updated.count !== 1) {
        return { outcome: "conflict" };
      }

      await tx.referralStatusHistory.create({
        data: {
          referralId,
          changedBy: req.user.userId,
          oldStatus: referral.status,
          newStatus: status,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: req.user.userId,
          actionType: "REFERRAL_STATUS_CHANGE",
        },
      });

      return {
        outcome: "updated",
        referral: { ...referral, status },
      };
    });

    if (result.outcome === "not_found") {
      return res.status(404).json({
        message: "Referral not found.",
      });
    }

    if (result.outcome === "conflict") {
      return res.status(409).json({
        message: "The status changed. Reload the referral and try again.",
      });
    }

    // Notify after the database transaction has committed.
    if (result.outcome === "updated") {
      await notifyReferralChanged(result.referral);
    }

    return res.json({
      referralId,
      status: result.referral.status,
      changed: result.outcome === "updated",
    });
  }
);

module.exports = router;