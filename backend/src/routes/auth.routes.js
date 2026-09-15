const express = require("express");
const speakeasy = require("speakeasy");
const bcrypt = require("bcryptjs");

const prisma = require("../lib/prisma");

const router = express.Router();


// Login endpoint
router.post("/login", async (req, res) => {

    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({
            status: "error",
            message: "Email and password are required."
        });
    }

    const user = await prisma.user.findUnique({ where: { email } });

    // Same message for "no such user" and "wrong password" so the response
    // doesn't reveal which emails have accounts.
    const passwordOk = user && user.passwordHash
        ? await bcrypt.compare(password, user.passwordHash)
        : false;

    if (!passwordOk) {
        return res.status(401).json({
            status: "error",
            message: "Invalid email or password."
        });
    }

    return res.json({
        status: "ok",
        message: "Password verified.",
        mfaRequired: user.mfaEnabled
    });
});


// Generate TOTP endpoint
router.post("/generate-totp", async (req, res) => {

    const { email } = req.body;

    if (!email) {
        return res.status(400).json({
            status: "error",
            message: "Email is required."
        });
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
        return res.status(404).json({
            status: "error",
            message: "User not found."
        });
    }

    const secret = speakeasy.generateSecret({
        name: `PatientPath:${email}`
    });

    // Save the secret now. mfaEnabled stays false until the user proves
    // their authenticator app works by passing /verify-totp once.
    await prisma.user.update({
        where: { userId: user.userId },
        data: { mfaSecret: secret.base32 }
    });

    return res.json({
        status: "ok",
        secret: secret.base32,
        otpauthUrl: secret.otpauth_url
    });
});


// Verify TOTP endpoint
router.post("/verify-totp", async (req, res) => {

    const { email, token } = req.body;

    if (!email || !token) {
        return res.status(400).json({
            status: "error",
            message: "Email and TOTP code are required."
        });
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || !user.mfaSecret) {
        return res.status(400).json({
            status: "error",
            message: "TOTP has not been set up for this user."
        });
    }

    const valid = speakeasy.totp.verify({
        secret: user.mfaSecret,
        encoding: "base32",
        token: String(token),
        window: 1 // allow one 30-second step of clock drift
    });

    if (!valid) {
        return res.status(401).json({
            status: "error",
            message: "Invalid TOTP code."
        });
    }

    if (!user.mfaEnabled) {
        await prisma.user.update({
            where: { userId: user.userId },
            data: { mfaEnabled: true }
        });
    }

    return res.json({
        status: "ok",
        message: "TOTP verified."
    });
});


module.exports = router;