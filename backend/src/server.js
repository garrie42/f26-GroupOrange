require("dotenv/config");

const app = require("./app");
const { startReferralAutomation } = require("./jobs/referralAutomation");

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`PatientPath backend running on port ${PORT}`);

    // Started here rather than in app.js so scripts that import the app
    // don't also start background jobs.
    startReferralAutomation();
});