const { WebSocketServer, WebSocket } = require("ws");
const prisma = require("./lib/prisma");
const loadUserAccess = require("./auth/loadUserAccess");
const { PERMISSIONS } = require("./auth/permissions");

const devAuthEnabled =
    process.env.DEV_AUTH_ENABLED === "true" &&
    process.env.NODE_ENV !== "production";

async function getAuthorizedReferralIds(user) {
    if (!user.permissions.has(PERMISSIONS.REFERRALS_READ)) {
        return new Set();
    }

    const referrals = await prisma.referral.findMany({
        where: {
            OR: [
                { refProviderId: user.userId },
                { recProviderId: user.userId },
                { patient: { is: { userId: user.userId } } }
            ]
        },
        select: { referralId: true }
    });

    return new Set(referrals.map((referral) => referral.referralId));
}

function setupWebSocket(server) {
    const wss = new WebSocketServer({
        server,
        path: "/ws"
    });

    wss.on("connection", async (ws, request) => {
        try {
            // Development authentication is disabled in production.
            if (!devAuthEnabled) {
                ws.close(1008, "Authentication unavailable");
                return;
            }

            // Browser WebSocket clients cannot set custom headers.
            // Accept the development account only after the guard above.
            const url = new URL(request.url, "http://localhost");
            const email =
                request.headers["x-dev-user"] ||
                url.searchParams.get("devUser");

            if (typeof email !== "string" || !email) {
                ws.close(1008, "Authentication required");
                return;
            }

            const account = await prisma.user.findUnique({
                where: { email },
                select: { userId: true }
            });

            if (!account) {
                ws.close(1008, "Authentication required");
                return;
            }

            const user = await loadUserAccess(account.userId);

            if (!user || !user.permissions.has(PERMISSIONS.REFERRALS_READ)) {
                ws.close(1008, "Permission denied");
                return;
            }

            const authorizedReferralIds = await getAuthorizedReferralIds(user);

            if (ws.readyState !== WebSocket.OPEN) {
                return;
            }

            ws.userId = user.userId;
            ws.authorizedReferralIds = authorizedReferralIds;

            console.log("Authorized WebSocket client connected");

            ws.send(JSON.stringify({
                type: "connection.ready"
            }));
        } catch (error) {
            console.error("WebSocket authentication error:", error.message);
            ws.close(1011, "Connection error");
        }
    });

    wss.on("connection", (ws) => {
        ws.on("close", () => {
            console.log("WebSocket client disconnected");
        });

        ws.on("error", (error) => {
            console.error("WebSocket client error:", error.message);
        });
    });

    return wss;
}

async function broadcastReferralStatusChange(wss, referralId, newStatus) {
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
        if (
            client.readyState !== WebSocket.OPEN ||
            !client.userId
        ) {
            continue;
        }

        // Recheck the user's current permissions.
        const user = await loadUserAccess(client.userId);

        if (!user || !user.permissions.has(PERMISSIONS.REFERRALS_READ)) {
            continue;
        }

        // Recheck access to this specific referral.
        const authorizedReferralIds = await getAuthorizedReferralIds(user);

        if (!authorizedReferralIds.has(referralId)) {
            continue;
        }

        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
            sentCount++;
        }
    }

    return sentCount;
}

module.exports = {
    setupWebSocket,
    broadcastReferralStatusChange
};