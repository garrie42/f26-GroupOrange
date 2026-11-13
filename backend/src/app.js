const express = require("express");

const logger = require("./middleware/logger");

const errorHandler = require("./middleware/errorHandler");

const devAuth = require("./middleware/devAuth");

const healthRoutes = require("./routes/health.routes");
const authRoutes = require("./routes/auth.routes");

const uploadRoutes = require("./routes/upload.routes");
const recordsRoutes = require("./routes/records.routes");


const meRoutes = require("./routes/me.routes");

const referralRoutes = require("./routes/referral.routes");
const accessRoutes = require("./routes/access.routes");
const consentRoutes = require("./routes/consent.routes");
const alertRoutes = require("./routes/alert.routes");
const syncRoutes = require("./routes/sync.routes");
const auditRoutes = require("./routes/audit.routes");

const app = express();

app.use(express.json());

app.use(logger);

// DEV ONLY: fills req.user from the x-dev-user header until real login exists.
// Remove when login issues sessions/tokens.
app.use(devAuth);

app.use("/api/health", healthRoutes);

app.use("/api/auth", authRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/records", recordsRoutes);

app.use("/api/me", meRoutes);

app.use("/api/referrals", referralRoutes);
app.use("/api/access", accessRoutes);
app.use("/api/consents", consentRoutes);
app.use("/api/alerts", alertRoutes);
app.use("/api/sync", syncRoutes);
app.use("/api/audit-logs", auditRoutes);

// Avoid sending database or AWS error details (which may contain secrets).
app.use(["/api/access", "/api/consents"], (error, req, res, next) => {
    if (res.headersSent) return next(error);

    if (!error.expose) {
        console.warn("Access request failed unexpectedly.");

        // Show error details locally to help diagnose failed requests.
        if (process.env.NODE_ENV !== "production") {
            console.error(error);
        }
    }

    res.status(error.expose ? error.status : 500).json({
        error: error.expose
            ? error.message
            : "Access request failed. Please try again."
    });
});

app.use(errorHandler);

module.exports = app;
