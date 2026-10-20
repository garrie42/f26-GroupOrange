const { WebSocketServer } = require("ws");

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

module.exports = {
    setupWebSocket
};