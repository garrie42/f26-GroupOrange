const express = require("express");

const logger = require("./middleware/logger");

const errorHandler = require("./middleware/errorHandler");

const devAuth = require("./middleware/devAuth");

const healthRoutes = require("./routes/health.routes");
const authRoutes = require("./routes/auth.routes");

const uploadRoutes = require("./routes/upload.routes");

const meRoutes = require("./routes/me.routes");

const referralRoutes = require("./routes/referrals.routes");

const app = express();

app.use(express.json());

app.use(logger);

// DEV ONLY: fills req.user from the x-dev-user header until real login exists.
// Remove when login issues sessions/tokens.
app.use(devAuth);

app.use("/api/health", healthRoutes);

app.use("/api/auth", authRoutes);
app.use("/api/upload", uploadRoutes);

app.use("/api/me", meRoutes);

app.use("/api/referrals", referralRoutes);
app.use(errorHandler);

module.exports = app;