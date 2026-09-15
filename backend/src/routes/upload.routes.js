const express = require("express");
const multer = require("multer");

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

router.post("/", upload.single("file"), (req, res) => {
    if (!req.file) {
        return res.status(400).json({
            error: "No file uploaded"
        });
    }

    res.status(200).json({
        message: "File uploaded successfully",
        fileName: req.file.originalname,
        fileSize: req.file.size,
        mimeType: req.file.mimetype
    });
});

module.exports = router;