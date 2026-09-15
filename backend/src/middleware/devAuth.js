const prisma = require("../lib/prisma");

// DEV-ONLY stand-in for real login sessions.
//
// Real authentication (session or JWT after TOTP) isn't built yet. Until it
// is, this lets us test RBAC by sending a seeded user's email in a header:
//
//     x-dev-user: test.provider@patientpath.dev
//
// It is an intentional authentication bypass, so it only runs when BOTH:
//   - DEV_AUTH_ENABLED=true in .env
//   - NODE_ENV is not "production"
// Delete this file and its app.use() line once real login issues tokens.

const enabled =
    process.env.DEV_AUTH_ENABLED === "true" && process.env.NODE_ENV !== "production";

if (process.env.DEV_AUTH_ENABLED === "true" && process.env.NODE_ENV === "production") {
    console.error("DEV_AUTH_ENABLED is ignored in production.");
}

if (enabled) {
    console.warn("WARNING: devAuth is ON. Any request can act as any user via the x-dev-user header.");
}

async function devAuth(req, res, next) {
    if (!enabled) {
        return next();
    }

    const email = req.get("x-dev-user");

    if (!email) {
        return next();
    }

    const user = await prisma.user.findUnique({
        where: { email },
        select: { userId: true }
    });

    if (user) {
        req.user = { userId: user.userId };
    }

    return next();
}

module.exports = devAuth;