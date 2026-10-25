const { WebSocketServer, WebSocket } = require("ws");
const prisma = require("./prisma");
const loadUserAccess = require("../auth/loadUserAccess");
const { PERMISSIONS } = require("../auth/permissions");

const connections = new Set();

function attachReferralSocket(server) {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 1024,
  });

  server.on("upgrade", async (request, socket, head) => {
    socket.on("error", () => {});

    const reject = (status) => {
      socket.end(
        `HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`
      );
    };

    try {
      const url = new URL(request.url, "http://localhost");

      if (url.pathname !== "/ws") {
        return reject("404 Not Found");
      }

      // This test authentication must never run in production.
      if (
        process.env.DEV_AUTH_ENABLED !== "true" ||
        process.env.NODE_ENV === "production"
      ) {
        return reject("401 Unauthorized");
      }

      // Only allow browser connections from the local frontend.
      const allowedOrigins = new Set([
        "http://localhost:5173",
        "http://127.0.0.1:5173",
      ]);

      if (!allowedOrigins.has(request.headers.origin)) {
        return reject("403 Forbidden");
      }

      const email = url.searchParams.get("devUser");

      if (!email) {
        return reject("401 Unauthorized");
      }

      const user = await prisma.user.findUnique({
        where: { email },
        select: { userId: true },
      });

      const access = user
        ? await loadUserAccess(user.userId)
        : null;

      if (!access?.permissions.has(PERMISSIONS.REFERRALS_READ)) {
        return reject("403 Forbidden");
      }

      if (socket.destroyed) return;

      wss.handleUpgrade(request, socket, head, (ws) => {
        ws.userId = access.userId;
        connections.add(ws);

        ws.on("close", () => connections.delete(ws));
        ws.on("error", () => connections.delete(ws));

        ws.send(JSON.stringify({ type: "connected" }));
      });
    } catch (error) {
      console.error("WebSocket connection failed:", error);
      if (!socket.destroyed) reject("500 Internal Server Error");
    }
  });
}

// Notify only the two providers involved in this referral.
// The client will fetch its authorized referral data again.
async function notifyReferralChanged(referral) {
  const recipients = new Set([
    referral.refProviderId,
    referral.recProviderId,
  ]);

  for (const ws of connections) {
    if (
      ws.readyState !== WebSocket.OPEN ||
      !recipients.has(ws.userId)
    ) {
      continue;
    }

    try {
      const access = await loadUserAccess(ws.userId);

      if (!access?.permissions.has(PERMISSIONS.REFERRALS_READ)) {
        ws.close(1008, "Access denied");
        continue;
      }

      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "referral.updated" }));
      }
    } catch (error) {
      console.error("WebSocket notification failed:", error);
    }
  }
}

module.exports = {
  attachReferralSocket,
  notifyReferralChanged,
};