const express = require("express");

const logger = require("./middleware/logger");

const errorHandler = require("./middleware/errorHandler");

const healthRoutes = require("./routes/health.routes");
const authRoutes = require("./routes/auth.routes");

const uploadRoutes = require("./routes/upload.routes");

const app = express();

app.use(express.json());

app.use(logger);

app.use("/api/health", healthRoutes);

app.use("/api/auth", authRoutes);
app.use("/api/upload", uploadRoutes);

app.use(errorHandler);

module.exports = app;