const express = require("express");

const router = express.Router();

router.post("/login", (req, res) => {
    res.json({
        status: "ok",
        message: "Running"
    });
});

module.exports = router;