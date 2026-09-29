const express = require("express");
const multer = require("multer");

const requirePermission = require("../middleware/requirePermission");
const { PERMISSIONS } = require("../auth/permissions");
const { encryptFile } = require("../utils/encryption");
const prisma = require("../lib/prisma");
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

    const encryptedFile = encryptFile(req.file.buffer);
    const storedFile = await storeEncryptedFile(encryptedFile);

    await prisma.auditLog.create({
        data: {
            userId: req.user.userId,
            actionType: "RECORD_UPLOAD",
            ipAddress: req.ip
        }
    });

    res.status(200).json({
        message: "File encrypted and stored successfully",
        storageId: storedFile.storageId,
        fileName: req.file.originalname,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        encryptedSize: encryptedFile.encryptedData.length
    });
});

module.exports = router;