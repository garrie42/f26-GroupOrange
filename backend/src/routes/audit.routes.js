const express = require("express");
const prisma = require("../lib/prisma");
const requirePermission = require("../middleware/requirePermission");
const { PERMISSIONS } = require("../auth/permissions");

const router = express.Router();

router.get(
    "/",
    requirePermission(PERMISSIONS.AUDIT_LOGS_READ),
    async (req, res) => {
        const {
            actionType,
            userId,
            startDate,
            endDate
        } = req.query;

        // Pagination
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;

        if (page < 1) {
            return res.status(400).json({
                error: "Page must be greater than 0"
            });
        }

        if (limit < 1 || limit > 100) {
            return res.status(400).json({
                error: "Limit must be between 1 and 100"
            });
        }

        const skip = (page - 1) * limit;

        // Filters
        const where = {};

        if (actionType) {
            where.actionType = actionType;
        }

        if (userId) {
            where.userId = userId;
        }

        // Date filtering
        if (startDate || endDate) {
            where.timestamp = {};

            if (startDate) {
                const start = new Date(startDate);

                if (isNaN(start.getTime())) {
                    return res.status(400).json({
                        error: "Invalid startDate"
                    });
                }

                where.timestamp.gte = start;
            }

            if (endDate) {
                const end = new Date(endDate);

                if (isNaN(end.getTime())) {
                    return res.status(400).json({
                        error: "Invalid endDate"
                    });
                }

                where.timestamp.lte = end;
            }
        }

        // Get the requested page of audit logs
        const logs = await prisma.auditLog.findMany({
            where,
            orderBy: {
                timestamp: "desc"
            },
            skip,
            take: limit
        });

        // Count matching logs for pagination
        const total = await prisma.auditLog.count({
            where
        });

        return res.json({
            logs,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    }
);

module.exports = router;