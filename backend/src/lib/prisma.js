// Shared Prisma client for the whole backend.
// Import this file anywhere you need the database:
//     const prisma = require("../lib/prisma");
//
// Prisma 7 no longer connects on its own. It needs a driver adapter,
// which is why we pass PrismaPg the DATABASE_URL from .env.

require("dotenv/config");

const { PrismaPg } = require("@prisma/adapter-pg");
const { PrismaClient } = require("../../generated/prisma/client.ts");

if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Copy backend/.env.example to backend/.env.");
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });

// One instance per process. Every new PrismaClient opens its own connection pool.
const prisma = new PrismaClient({ adapter });

module.exports = prisma;