const express = require("express");
const speakeasy = require("speakeasy");

const router = express.Router();


// Login endpoint
router.post("/login", (req, res) => {

    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({
            status: "error",
            message: "Email and password are required."
        });
    }


    return res.json({
        status: "ok",
        message: "Login information received."
    });
});


// Generate TOTP endpoint
router.post("/generate-totp", (req, res) => {

    const { email } = req.body;

    if (!email) {
        return res.status(400).json({
            status: "error",
            message: "Email is required."
        });
    }

    const secret = speakeasy.generateSecret({
        name: `PatientPath:${email}`
    });


    return res.json({
        status: "ok",
        secret: secret.base32,
        otpauthUrl: secret.otpauth_url
    });
});


// Verify TOTP endpoint
router.post("/verify-totp", (req, res) => {

    const { email, token } = req.body;

    if (!email || !token) {
        return res.status(400).json({
            status: "error",
            message: "Email and TOTP code are required."
        });
    }


    return res.json({
        status: "ok",
        message: "TOTP information received."
    });
});


module.exports = router;