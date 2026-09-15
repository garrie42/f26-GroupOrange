const express = require("express");

const loadUserAccess = require("../auth/loadUserAccess");

const router = express.Router();

// GET /api/me
// Returns the current user's role and permissions so the frontend can decide
// which nav items to show (issues #15 / #17). The frontend only uses this for
// display; the backend still enforces every permission on every route.
router.get("/", async (req, res) => {
    if (!req.user || !req.user.userId) {
        return res.status(401).json({
            status: "error",
            message: "Authentication required."
        });
    }

    const access = await loadUserAccess(req.user.userId);

    if (!access) {
        return res.status(401).json({
            status: "error",
            message: "Authentication required."
        });
    }

    return res.json({
        status: "ok",
        user: {
            userId: access.userId,
            name: access.name,
            email: access.email,
            role: access.role,
            permissions: [...access.permissions].sort()
        }
    });
});

module.exports = router;