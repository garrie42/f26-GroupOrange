require("dotenv/config");

const http = require("node:http");
const app = require("./app");
const { attachReferralSocket } = require("./lib/referralSocket");

const PORT = process.env.PORT || 3000;
const server = http.createServer(app);

attachReferralSocket(server);

server.listen(PORT, () => {
  console.log(`PatientPath backend running on port ${PORT}`);
});