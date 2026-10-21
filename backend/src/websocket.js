const { WebSocketServer, WebSocket } = require("ws");

function setupWebSocket(server) {
    const wss = new WebSocketServer({
        server,
        path: "/ws"
    });

    wss.on("connection", (ws) => {
        console.log("WebSocket client connected");

        ws.on("close", () => {
            console.log("WebSocket client disconnected");
        });

        ws.on("error", (error) => {
            console.error("WebSocket client error:", error.message);
        });
    });

    return wss;
}

// Send a referral status-change event to authorized clients.
function broadcastReferralStatusChange(wss, referralId, newStatus) {
    if (!wss || !referralId || !newStatus) {
        return 0;
    }

    const message = JSON.stringify({
        type: "referral.status_changed",
        referralId,
        status: newStatus
    });

    let sentCount = 0;

    for (const client of wss.clients) {
        // Connections must be authenticated and authorized before
        // they can receive referral-specific information.
        if (
            client.readyState !== WebSocket.OPEN ||
            client.authorizedReferralIds?.has(referralId) !== true
        ) {
            continue;
        }

        client.send(message);
        sentCount++;
    }

    return sentCount;
}

module.exports = {
    setupWebSocket,
    broadcastReferralStatusChange
};
