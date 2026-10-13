// Runs the referral automation once, right now, using the settings in .env.
//
//     npm run automation:run
//
// Handy during the demo to trigger a check on cue instead of waiting for the
// next scheduled tick. Safe to run any number of times: each alert fires only
// once per referral.

require("dotenv/config");

const prisma = require("../src/lib/prisma");
const { readConfig, runReferralAutomation } = require("../src/jobs/referralAutomation");

async function main() {
    const config = readConfig();
    console.log(
        `Checking referrals: stale after ${config.staleAfterMinutes} min, ` +
        `escalate after ${config.escalateAfterMinutes} min.`
    );

    const { stale, escalated } = await runReferralAutomation({ config });

    console.log(`Newly stale:     ${stale.length}${stale.length ? `  ${stale.join(", ")}` : ""}`);
    console.log(`Newly escalated: ${escalated.length}${escalated.length ? `  ${escalated.join(", ")}` : ""}`);
}

main()
    .catch((err) => {
        console.error(err);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());