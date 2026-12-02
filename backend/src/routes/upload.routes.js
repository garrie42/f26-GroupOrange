const express = require("express");
const multer = require("multer");

const requirePermission = require("../middleware/requirePermission");
const { PERMISSIONS } = require("../auth/permissions");
const prisma = require("../lib/prisma");
const { createStorage } = require("../access/storage");
const { readConfig, uuid, fail } = require("../access/tokens");
const { validatePatientPdf } = require("../utils/validatePatientPDF");

const router = express.Router();

const allowedMimeTypes = [
    "application/pdf",
    "image/jpeg",
    "image/png"
];

const upload = multer({
    storage: multer.memoryStorage(),

    limits: {
        fileSize: 10 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {
        if (allowedMimeTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            const error = new Error(
                "Only PDF, JPEG, and PNG files are allowed."
            );
            error.status = 400;
            cb(error);
        }
    }
});

router.post(
    "/",
    requirePermission(PERMISSIONS.RECORDS_UPLOAD),
    upload.single("file"),
    async (req, res) => {
        if (!req.file) {
            return res.status(400).json({
                error: "No file uploaded."
            });
        }

        if (!req.body.referralId) {
            return res.status(400).json({
                error: "Select a referral before uploading a patient record."
            });
        }

        const referralId = uuid(req.body.referralId, "referralId");

        const referral = await prisma.referral.findUnique({
            where: { referralId },
            include: {
                patient: {
                    select: {
                        firstName: true
                    }
                }
            }
        });

        if (
            !referral ||
            referral.refProviderId !== req.user.userId
        ) {
            throw fail(403, "Select a referral you created.");
        }

        // Read the expected name from the database.
        // Validate before saving the file or creating a record.
        await validatePatientPdf(req.file, referral.patient);

        const config = readConfig();
        const storage = createStorage(config);

        let storageKey;

        try {
            storageKey = await storage.store(
                req.file.buffer,
                referral.patientId,
                req.file.mimetype
            );
        } catch {
            throw fail(503, "Record storage is unavailable.");
        }

        let record;

        try {
            record = await prisma.$transaction(async (tx) => {
                await tx.$queryRaw`
                    SELECT referral_id
                    FROM referrals
                    WHERE referral_id = ${referralId}::uuid
                    FOR UPDATE
                `;

                const current = await tx.referral.findUnique({
                    where: { referralId },
                    include: {
                        patient: {
                            select: {
                                firstName: true
                            }
                        }
                    }
                });

                if (
                    !current ||
                    current.refProviderId !== req.user.userId ||
                    current.patientId !== referral.patientId ||
                    current.patient.firstName !== referral.patient.firstName
                ) {
                    throw fail(
                        409,
                        "The referral or patient changed during upload. " +
                        "Please select the referral again and retry."
                    );
                }

                const created = await tx.record.create({
                    data: {
                        patientId: referral.patientId,
                        uploadedBy: req.user.userId,
                        fileType: req.file.mimetype,
                        storageKey,
                        storageBackend: config.backend,
                        referrals: {
                            create: {
                                referralId
                            }
                        }
                    }
                });

                await tx.auditLog.create({
                    data: {
                        userId: req.user.userId,
                        actionType: "RECORD_UPLOAD",
                        resourceId: created.recordId,
                        ipAddress: req.ip
                    }
                });

                return created;
            });
        } catch (error) {
            try {
                await storage.remove(storageKey);
            } catch {
                console.warn(
                    "Failed to clean up an unlinked record upload."
                );
            }

            throw error;
        }

        return res.status(200).json({
            message: "Patient name checked and file stored successfully.",
            patientNameMatched: true,
            recordId: record.recordId,
            referralId,
            fileName: req.file.originalname,
            fileSize: req.file.size,
            mimeType: req.file.mimetype
        });
    }
);

module.exports = router;