require("dotenv/config");

const http = require("http");
const app = require("./app");
const { startReferralAutomation } = require("./jobs/referralAutomation");
const { setupWebSocket } = require("./websocket");

const PORT = process.env.PORT || 3000;

// Create an HTTP server using the existing Express app.
const server = http.createServer(app);

// Attach WebSocket connections to the same server.
const wss = setupWebSocket(server);

// Make the WebSocket server available to Express routes.
app.set("wss", wss);

server.listen(PORT, () => {
    console.log(`PatientPath backend running on port ${PORT}`);

    // Started here rather than in app.js so scripts that import the app
    // don't also start background jobs.
    startReferralAutomation();
});
