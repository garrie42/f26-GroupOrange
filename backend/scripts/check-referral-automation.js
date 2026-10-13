// Referral automation check (issue #65): confirms the stale/escalation job
// alerts the right referrals, fires each alert only once, and never resets a
// referral's inactivity clock.
//
//     npm run check:automation
//
// Needs the dev data from `npm run seed`. The server does not need to be
// running. Creates its own test referrals with backdated activity times and
// deletes them when done (their alerts go with them). The audit_logs rows it
// writes stay, because that table is append-only.

require("dotenv/config");

const prisma = require("../src/lib/prisma");
const { readConfig, runReferralAutomation } = require("../src/jobs/referralAutomation");

const HOUR = 60 * 60 * 1000;
const RULES = { enabled: true, staleAfterMinutes: 48 * 60, escalateAfterMinutes: 72 * 60, schedule: "*/5 * * * *" };

let failures = 0;
const createdIds = [];

function check(label, ok, detail = "") {
    console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
    if (!ok) failures++;
}

function throws(fn) {
    try {
        fn();
        return false;
    } catch {
        return true;
    }
}

function checkConfig() {
    console.log("\nConfig");

    const defaults = readConfig({});
    check("defaults are 48hr / 72hr", defaults.staleAfterMinutes === 2880 && defaults.escalateAfterMinutes === 4320);

    const demo = readConfig({
        REFERRAL_STALE_AFTER_MINUTES: "2",
        REFERRAL_ESCALATE_AFTER_MINUTES: "3",
        REFERRAL_AUTOMATION_SCHEDULE: "*/30 * * * * *"
    });
    check("demo values accepted (2 / 3 min, every 30s)", demo.staleAfterMinutes === 2 && demo.escalateAfterMinutes === 3);

    check("off switch works", readConfig({ REFERRAL_AUTOMATION_ENABLED: "false" }).enabled === false);
    check("rejects escalation not after stale", throws(() => readConfig({ REFERRAL_STALE_AFTER_MINUTES: "10", REFERRAL_ESCALATE_AFTER_MINUTES: "10" })));
    check("rejects a non-number", throws(() => readConfig({ REFERRAL_STALE_AFTER_MINUTES: "two" })));
    check("rejects a bad cron expression", throws(() => readConfig({ REFERRAL_AUTOMATION_SCHEDULE: "every 5 minutes" })));
}

async function makeReferral(status, idleHours, now, provider, patient) {
    const referral = await prisma.referral.create({
        data: {
            patientId: patient.patientId,
            refProviderId: provider.userId,
            recProviderId: provider.userId,
            status,
            createdAt: new Date(now.getTime() - (idleHours + 1) * HOUR),
            lastActivityAt: new Date(now.getTime() - idleHours * HOUR)
        }
    });
    createdIds.push(referral.referralId);
    return referral;
}

async function alertTypes(referralId) {
    const alerts = await prisma.referralAlert.findMany({ where: { referralId }, orderBy: { alertType: "asc" } });
    return alerts.map((a) => a.alertType).join(",") || "none";
}

async function auditMatchesAlerts(now) {
    const [staleAlerts, escAlerts, staleAudit, escAudit] = await Promise.all([
        prisma.referralAlert.count({ where: { alertType: "STALE", firedAt: now } }),
        prisma.referralAlert.count({ where: { alertType: "ESCALATED", firedAt: now } }),
        prisma.auditLog.count({ where: { actionType: "REFERRAL_STALE", timestamp: now } }),
        prisma.auditLog.count({ where: { actionType: "REFERRAL_ESCALATED", timestamp: now } })
    ]);
    return staleAlerts === staleAudit && escAlerts === escAudit;
}

async function checkJob() {
    console.log("\nJob (real 48hr / 72hr rules)");

    const provider = await prisma.user.findUnique({ where: { email: "test.provider@patientpath.dev" } });
    const patient = await prisma.patient.findFirst({ where: { user: { email: "test.patient@patientpath.dev" } } });
    if (!provider || !patient) {
        check("dev data present", false, "run npm run seed");
        return;
    }

    // Whole milliseconds so timestamps round-trip through Postgres exactly.
    const now = new Date(Math.floor(Date.now() / 1000) * 1000);

    const pending49 = await makeReferral("PENDING", 49, now, provider, patient);
    const review73 = await makeReferral("IN_REVIEW", 73, now, provider, patient);
    const pending1 = await makeReferral("PENDING", 1, now, provider, patient);
    const accepted100 = await makeReferral("ACCEPTED", 100, now, provider, patient);
    const complete100 = await makeReferral("COMPLETE", 100, now, provider, patient);

    check("backdated activity time was stored", (await prisma.referral.findUnique({ where: { referralId: pending49.referralId } })).lastActivityAt.getTime() === pending49.lastActivityAt.getTime());

    const first = await runReferralAutomation({ now, config: RULES });

    check("PENDING idle 49hr -> STALE only", (await alertTypes(pending49.referralId)) === "STALE");
    check("IN_REVIEW idle 73hr -> STALE + ESCALATED", (await alertTypes(review73.referralId)) === "STALE,ESCALATED");
    check("PENDING idle 1hr -> no alert", (await alertTypes(pending1.referralId)) === "none");
    check("ACCEPTED is never alerted", (await alertTypes(accepted100.referralId)) === "none");
    check("COMPLETE is never alerted", (await alertTypes(complete100.referralId)) === "none");
    check("run reports the new alerts", first.stale.includes(pending49.referralId) && first.escalated.includes(review73.referralId));
    check("one audit row per alert", await auditMatchesAlerts(now));

    const after = await prisma.referral.findUnique({ where: { referralId: pending49.referralId } });
    check("job did not reset lastActivityAt", after.lastActivityAt.getTime() === pending49.lastActivityAt.getTime());

    // Same moment again: nothing new should fire for our referrals.
    const second = await runReferralAutomation({ now, config: RULES });
    const ours = (ids) => ids.filter((id) => createdIds.includes(id));
    check("second run fires nothing new (alerts fire once)", ours(second.stale).length === 0 && ours(second.escalated).length === 0);
    check("still exactly 3 alerts on test referrals", (await prisma.referralAlert.count({ where: { referralId: { in: createdIds } } })) === 3);

    // 24 hours later the 49hr referral is at 73hr: it escalates, stale doesn't repeat.
    const later = new Date(now.getTime() + 24 * HOUR);
    const third = await runReferralAutomation({ now: later, config: RULES });
    check("49hr referral escalates once it passes 72hr", third.escalated.includes(pending49.referralId) && (await alertTypes(pending49.referralId)) === "STALE,ESCALATED");
    check("stale alert not repeated", !third.stale.includes(pending49.referralId));

    // Activity on a referral bumps its clock (that's how a referral gets "worked").
    await prisma.referral.update({ where: { referralId: pending1.referralId }, data: { status: "IN_REVIEW" } });
    const worked = await prisma.referral.findUnique({ where: { referralId: pending1.referralId } });
    check("a status change counts as activity", worked.lastActivityAt.getTime() > pending1.lastActivityAt.getTime());
}

async function main() {
    checkConfig();
    try {
        await checkJob();
    } finally {
        if (createdIds.length > 0) {
            await prisma.referral.deleteMany({ where: { referralId: { in: createdIds } } });
        }
    }

    console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
    if (failures > 0) process.exitCode = 1;
}

main()
    .catch((err) => {
        console.error(err);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());