const crypto = require("node:crypto");

function fail(status, message) {
    return Object.assign(new Error(message), { status, expose: true });
}

function uuid(value, name) {
    if (typeof value !== "string" || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)) {
        throw fail(400, `${name} must be a UUID.`);
    }
    return value.toLowerCase();
}

const hashToken = token => crypto.createHash("sha256").update(token).digest("hex");

function readConfig(env = process.env) {
    const config = { backend: env.ACCESS_BACKEND || "local", region: env.AWS_REGION,
        bucket: env.ACCESS_S3_BUCKET, roleArn: env.ACCESS_ROLE_ARN };
    if (!["local", "aws"].includes(config.backend)) throw fail(503, "Invalid ACCESS_BACKEND.");
    if (config.backend === "local" && env.NODE_ENV === "production") {
        throw fail(503, "Local demo tokens are disabled in production.");
    }
    if (config.backend === "aws" && (!config.region ||
        !/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(config.bucket || "") ||
        !/^arn:aws(?:-us-gov|-cn)?:iam::\d{12}:role\/[\w+=,.@/-]+$/.test(config.roleArn || ""))) {
        throw fail(503, "Configure AWS_REGION, ACCESS_S3_BUCKET and ACCESS_ROLE_ARN.");
    }
    return config;
}

function sessionPolicy(grant) {
    const resources = grant.records.map(({ storageKey }) => {
        if (!/^records\/[a-f0-9-]{36}\/[a-f0-9-]{36}$/.test(storageKey)) {
            throw fail(409, "Record has an invalid storage key.");
        }
        return `arn:${grant.roleArn.split(":")[1]}:s3:::${grant.bucket}/${storageKey}`;
    });
    const policy = JSON.stringify({ Version: "2012-10-17", Statement: [{ Effect: "Allow",
        Action: "s3:GetObject", Resource: resources,
        Condition: { DateLessThan: { "aws:CurrentTime": grant.expiresAt.toISOString() } } }] });
    if (!resources.length || policy.length > 2048) throw fail(400, "Select fewer records for this grant.");
    return policy;
}

function createTokens(config, clients = {}) {
    return {
        async issue(grant) {
            if (grant.backend === "local") return { token: crypto.randomBytes(32).toString("base64url"),
                expiration: grant.expiresAt.toISOString() };
            const { STSClient, AssumeRoleCommand } = require("@aws-sdk/client-sts");
            const client = clients.sts || new STSClient({ region: config.region, maxAttempts: 1 });
            try {
                const { Credentials: c } = await client.send(new AssumeRoleCommand({
                    RoleArn: grant.roleArn, RoleSessionName: grant.sessionName,
                    DurationSeconds: 900, Policy: sessionPolicy(grant)
                }), { abortSignal: AbortSignal.timeout(15000) });
                if (!c?.AccessKeyId || !c.SecretAccessKey || !c.SessionToken || !c.Expiration) {
                    throw new Error("Incomplete STS response");
                }
                return { accessKeyId: c.AccessKeyId, secretAccessKey: c.SecretAccessKey,
                    sessionToken: c.SessionToken, expiration: new Date(Math.min(
                        c.Expiration.getTime(), grant.expiresAt.getTime())).toISOString() };
            } finally { if (!clients.sts) client.destroy(); }
        },
        async revoke(grant) {
            if (grant.backend !== "aws") return;
            const { IAMClient, PutRolePolicyCommand, DeleteRolePolicyCommand } = require("@aws-sdk/client-iam");
            const client = clients.iam || new IAMClient({ region: config.region, maxAttempts: 1 });
            const input = { RoleName: grant.roleArn.split("/").at(-1), PolicyName: `PatientPathRevoke-${grant.grantId}` };
            const expired = grant.expiresAt <= new Date();
            try {
                await client.send(expired ? new DeleteRolePolicyCommand(input) : new PutRolePolicyCommand({ ...input,
                    PolicyDocument: JSON.stringify({ Version: "2012-10-17", Statement: [{
                        Effect: "Deny", Action: "*", Resource: "*",
                        Condition: { StringLike: { "aws:userid": `*:${grant.sessionName}` } }
                    }] })
                }), { abortSignal: AbortSignal.timeout(15000) });
            } catch (error) {
                if (!(expired && error.name === "NoSuchEntityException")) throw error;
            } finally { if (!clients.iam) client.destroy(); }
        }
    };
}

module.exports = { createTokens, sessionPolicy, hashToken, readConfig, fail, uuid };
