// Scheduled referral automation (issue #65).
//
// On a schedule, finds referrals that have been waiting on the specialist too
// long and raises alerts:
//   - STALE      after 48 hours with no activity
//   - ESCALATED  after 72 hours with no activity
//
// "Activity" is Referral.lastActivityAt, which Prisma bumps on every write to
// the referral row (it is @updatedAt). Only PENDING and IN_REVIEW referrals are
// watched; once a referral is ACCEPTED or COMPLETE nobody is waiting on it.
//
// Each alert fires once per referral. It is stored in referral_alerts (one row
// per referral per type, enforced by a unique constraint) and logged to
// audit_logs. The job never writes to the referrals table, because that would
// reset lastActivityAt and the referral would never escalate.
//
// Every number lives in .env so the demo can compress 48/72 hours into minutes
// without touching code. See backend/.env.example.

const cron = require("node-cron");
const prisma = require("../lib/prisma");

const WATCHED_STATUSES = ["PENDING", "IN_REVIEW"];

const DEFAULTS = Object.freeze({
    enabled: true,
    staleAfterMinutes: 48 * 60,
    escalateAfterMinutes: 72 * 60,
    schedule: "*/5 * * * *"
});

// Reads and validates the automation settings. Throws on bad values so a typo
// in .env stops the server at startup instead of silently never alerting.
function readConfig(env = process.env) {
    const config = {
        enabled: env.REFERRAL_AUTOMATION_ENABLED
            ? env.REFERRAL_AUTOMATION_ENABLED.trim().toLowerCase() !== "false"
            : DEFAULTS.enabled,
        staleAfterMinutes: parseMinutes(env, "REFERRAL_STALE_AFTER_MINUTES", DEFAULTS.staleAfterMinutes),
        escalateAfterMinutes: parseMinutes(env, "REFERRAL_ESCALATE_AFTER_MINUTES", DEFAULTS.escalateAfterMinutes),
        schedule: env.REFERRAL_AUTOMATION_SCHEDULE?.trim() || DEFAULTS.schedule
    };

    if (config.escalateAfterMinutes <= config.staleAfterMinutes) {
        throw new Error(
            `REFERRAL_ESCALATE_AFTER_MINUTES (${config.escalateAfterMinutes}) must be greater than ` +
            `REFERRAL_STALE_AFTER_MINUTES (${config.staleAfterMinutes}).`
        );
    }

    if (!cron.validate(config.schedule)) {
        throw new Error(`REFERRAL_AUTOMATION_SCHEDULE is not a valid cron expression: "${config.schedule}"`);
    }

    return config;
}

function parseMinutes(env, name, fallback) {
    const raw = env[name];

    if (raw === undefined || raw.trim() === "") {
        return fallback;
    }

    const value = Number(raw);

    if (!Number.isFinite(value) || value <= 0) {
        throw new Error(`${name} must be a positive number of minutes, got "${raw}".`);
    }

    return value;
}

// One pass of the automation. Returns the referral IDs that got a new alert.
//
// `now` can be passed in so the check script can test the thresholds without
// waiting 48 hours. The server always uses the real time.
async function runReferralAutomation({ now = new Date(), config = readConfig() } = {}) {
    const staleCutoff = minutesBefore(now, config.staleAfterMinutes);
    const escalateCutoff = minutesBefore(now, config.escalateAfterMinutes);

    // Stale runs first so a referral that is already past 72 hours (say the
    // server was off for a while) gets both alerts, in order, in one pass.
    const stale = await fireAlerts({ alertType: "STALE", auditAction: "REFERRAL_STALE", cutoff: staleCutoff, now });
    const escalated = await fireAlerts({ alertType: "ESCALATED", auditAction: "REFERRAL_ESCALATED", cutoff: escalateCutoff, now });

    return { stale, escalated };
}

async function fireAlerts({ alertType, auditAction, cutoff, now }) {
    return prisma.$transaction(async (tx) => {
        // Uses the (status, last_activity_at) index on referrals.
        const due = await tx.referral.findMany({
            where: {
                status: { in: WATCHED_STATUSES },
                lastActivityAt: { lte: cutoff },
                alerts: { none: { alertType } }
            },
            select: { referralId: true }
        });

        if (due.length === 0) {
            return [];
        }

        // skipDuplicates + the unique (referral_id, alert_type) constraint means
        // two overlapping runs can't double-fire. Only rows actually inserted
        // come back, so the audit log matches the alerts table exactly.
        const created = await tx.referralAlert.createManyAndReturn({
            data: due.map(({ referralId }) => ({ referralId, alertType, firedAt: now })),
            skipDuplicates: true,
            select: { referralId: true }
        });

        if (created.length > 0) {
            //System action, so no userID. resourceID points at the flagged referral.
            await tx.auditLog.createMany({
                data: created.map(({ referralId }) => ({
                    actionType: auditAction,
                    timestamp: now,
                    resourceId: referralId
                }))
            });
        }

        

       

        return created.map(({ referralId }) => referralId);
    });
}

function minutesBefore(date, minutes) {
    return new Date(date.getTime() - minutes * 60 * 1000);
}

// Starts the recurring job. Called from server.js after the server is up.
// Returns the node-cron task, or null when the automation is turned off.
function startReferralAutomation(config = readConfig()) {
    if (!config.enabled) {
        console.log("Referral automation is off (REFERRAL_AUTOMATION_ENABLED=false).");
        return null;
    }

    const task = cron.schedule(
        config.schedule,
        async () => {
            const { stale, escalated } = await runReferralAutomation({ config });

            if (stale.length > 0 || escalated.length > 0) {
                console.log(`Referral automation: ${stale.length} newly stale, ${escalated.length} newly escalated.`);
            }
        },
        // Skip a tick if the previous run is still going instead of stacking runs.
        { name: "referral-automation", noOverlap: true }
    );

    task.on("execution:failed", (ctx) => {
        console.error("Referral automation run failed:", ctx.execution?.error);
    });

    console.log(
        `Referral automation on: stale after ${config.staleAfterMinutes} min, ` +
        `escalate after ${config.escalateAfterMinutes} min, schedule "${config.schedule}".`
    );

    return task;
}

module.exports = {
    WATCHED_STATUSES,
    readConfig,
    runReferralAutomation,
    startReferralAutomation
};