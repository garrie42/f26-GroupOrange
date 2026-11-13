const express = require("express");
const prisma = require("../lib/prisma");
const requirePermission = require("../middleware/requirePermission");
const { PERMISSIONS } = require("../auth/permissions");

const router = express.Router();

const RECENT_LIMIT = 20;

// Lists the records this user recently opened (US5 offline record access).
// The frontend's Service Worker uses this list to decide which record files
// to keep cached. Every call re-checks access, so a revoked or expired grant
// drops the record from the list and the cache can't outlive consent.
router.get(
    "/recent",
    requirePermission(PERMISSIONS.RECORDS_READ),
    async (req, res) => {
        const userId = req.user.userId;
        const now = new Date();

        // 1. Recent opens, newest first. readRecord logs RECORD_ACCESS with the
        //    recordId as resourceId every time a file is read through a grant.
        const opens = await prisma.auditLog.findMany({
            where: { userId, actionType: "RECORD_ACCESS", resourceId: { not: null } },
            orderBy: { timestamp: "desc" },
            take: RECENT_LIMIT * 5,
            select: { resourceId: true, timestamp: true }
        });

        // Keep only the latest open of each record.
        const lastOpened = new Map();
        for (const open of opens) {
            if (!lastOpened.has(open.resourceId)) lastOpened.set(open.resourceId, open.timestamp);
            if (lastOpened.size === RECENT_LIMIT) break;
        }
        const recordIds = [...lastOpened.keys()];

        // 2. Grants that still allow this user to read those records. Same rules
        //    readRecord enforces: active, not expired, consent still in place,
        //    and this user is the receiving provider on the referral.
        const grants = recordIds.length === 0 ? [] : await prisma.accessGrant.findMany({
            where: {
                recipientId: userId,
                status: "ACTIVE",
                expiresAt: { gt: now },
                revokedAt: null,
                consent: { is: { isActive: true, revokedAt: null } },
                referral: { is: { recProviderId: userId } },
                records: { some: { recordId: { in: recordIds } } }
            },
            select: {
                grantId: true,
                expiresAt: true,
                records: {
                    where: { recordId: { in: recordIds } },
                    select: {
                        record: {
                            select: {
                                recordId: true,
                                fileType: true,
                                uploadDate: true,
                                patient: { select: { patientId: true, firstName: true } }
                            }
                        }
                    }
                }
            }
        });

        // A record can be in more than one grant; keep the one that lasts longest.
        const byRecord = new Map();
        for (const grant of grants) {
            for (const { record } of grant.records) {
                const current = byRecord.get(record.recordId);
                if (!current || grant.expiresAt > current.grantExpiresAt) {
                    byRecord.set(record.recordId, {
                        ...record,
                        grantId: grant.grantId,
                        grantExpiresAt: grant.expiresAt,
                        lastAccessedAt: lastOpened.get(record.recordId)
                    });
                }
            }
        }

        // Back in "most recently opened" order. Metadata only, no file contents.
        const records = recordIds.filter((id) => byRecord.has(id)).map((id) => byRecord.get(id));

        // Only this user's browser may store it, and it must check back each
        // time. Express adds an ETag, so an unchanged list costs a 304 with no body.
        res.set("Cache-Control", "private, no-cache");

        return res.json({ records });
    }
);

module.exports = router;