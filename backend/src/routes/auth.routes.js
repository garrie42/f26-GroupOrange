const express = require("express");

const router = express.Router();

router.post("/login", (req, res) => {

    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({
            status: "error",
            message: "Email and password are required."
        });
    }

    res.json({
        status: "ok",
        message: "Login information received."
    });
});

module.exports = router;