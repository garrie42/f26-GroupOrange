const express = require("express");
const multer = require("multer");

const requirePermission = require("../middleware/requirePermission");
const { PERMISSIONS } = require("../auth/permissions");
const prisma = require("../lib/prisma");
const { createStorage } = require("../access/storage");
const { readConfig, uuid, fail } = require("../access/tokens");
const { encryptFile } = require("../utils/encryption");
const { storeEncryptedFile } = require("../utils/storage");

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
            const error = new Error("Unsupported file type");
            error.status = 400;
            cb(error);
        }
    }
});

// Permission check runs BEFORE multer, so unauthorized users are rejected
// before the server buffers their file into memory.
router.post("/", requirePermission(PERMISSIONS.RECORDS_UPLOAD), upload.single("file"), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({
            error: "No file uploaded"
        });
    }

    // Preserve the original upload UI. API callers can optionally attach a file
    // to a referral so it becomes a record that can be granted access.
    if (!req.body.referralId) {
        const encryptedFile = encryptFile(req.file.buffer);
        const storedFile = await storeEncryptedFile(encryptedFile);
        await prisma.auditLog.create({ data: { userId: req.user.userId,
            actionType: "RECORD_UPLOAD", ipAddress: req.ip } });
        return res.json({ message: "File encrypted and stored successfully", storageId: storedFile.storageId,
            fileName: req.file.originalname, fileSize: req.file.size, mimeType: req.file.mimetype,
            encryptedSize: encryptedFile.encryptedData.length });
    }
    const referralId = uuid(req.body.referralId, "referralId");
    const referral = await prisma.referral.findUnique({ where: { referralId } });
    if (!referral || referral.refProviderId !== req.user.userId) throw fail(403, "Select a referral you created.");
    const config = readConfig();
    const storage = createStorage(config);
    let storageKey;
    try { storageKey = await storage.store(req.file.buffer, referral.patientId, req.file.mimetype); }
    catch { throw fail(503, "Record storage is unavailable."); }
    let record;
    try {
        record = await prisma.$transaction(async tx => {
            await tx.$queryRaw`SELECT referral_id FROM referrals WHERE referral_id = ${referralId}::uuid FOR UPDATE`;
            const current = await tx.referral.findUnique({ where: { referralId } });
            if (!current || current.refProviderId !== req.user.userId || current.patientId !== referral.patientId) {
                throw fail(409, "Referral changed during upload.");
            }
            const created = await tx.record.create({ data: { patientId: referral.patientId,
                uploadedBy: req.user.userId, fileType: req.file.mimetype, storageKey,
                storageBackend: config.backend, referrals: { create: { referralId } } } });
            await tx.auditLog.create({ data: { userId: req.user.userId, actionType: "RECORD_UPLOAD",
                resourceId: created.recordId, ipAddress: req.ip } });
            return created;
        });
    } catch (error) {
        try { await storage.remove(storageKey); }
        catch { console.warn("Failed to clean up an unlinked record upload."); }
        throw error;
    }

    res.status(200).json({
        message: "File encrypted and stored successfully",
        recordId: record.recordId,
        referralId,
        fileName: req.file.originalname,
        fileSize: req.file.size,
        mimeType: req.file.mimetype
    });
});

module.exports = router;
