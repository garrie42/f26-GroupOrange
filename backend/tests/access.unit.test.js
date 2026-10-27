const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readConfig, createTokens, hashToken, sessionPolicy } = require("../src/access/tokens");
const config = { backend: "aws", region: "us-east-1", bucket: "patientpath-test",
    roleArn: "arn:aws:iam::123456789012:role/PatientPathAccess" };
const grant = { ...config, grantId: randomUUID(), sessionName: `pp-${randomUUID()}`,
    expiresAt: new Date(Date.now() + 900000), records: [{ storageKey: `records/${randomUUID()}/${randomUUID()}` }] };

test("local tokens are random, hashable, and require no encryption key", async () => {
    const tokens = createTokens(readConfig({}));
    const a = await tokens.issue({ ...grant, backend: "local" });
    const b = await tokens.issue({ ...grant, backend: "local" });
    assert.notEqual(a.token, b.token);
    assert.equal(hashToken(a.token).length, 64);
    assert.notEqual(hashToken(a.token), a.token);
    assert.throws(() => readConfig({ NODE_ENV: "production" }), { status: 503 });
    assert.throws(() => readConfig({ ACCESS_BACKEND: "aws" }), { status: 503 });
});

test("IAM scope allows only exact object reads before the fixed deadline", () => {
    const policy = JSON.parse(sessionPolicy(grant)).Statement[0];
    assert.equal(policy.Action, "s3:GetObject");
    assert.deepEqual(policy.Resource, [`arn:aws:s3:::${grant.bucket}/${grant.records[0].storageKey}`]);
    assert.equal(policy.Condition.DateLessThan["aws:CurrentTime"], grant.expiresAt.toISOString());
    assert.throws(() => sessionPolicy({ ...grant, records: [{ storageKey: "records/*" }] }));
    assert.throws(() => sessionPolicy({ ...grant, records: [] }));
    assert.throws(() => sessionPolicy({ ...grant, records: Array(30).fill(grant.records[0]) }));
});

test("AWS adapter issues scoped credentials and denies only that session", async () => {
    const calls = [];
    const tokens = createTokens(config, {
        sts: { send: async command => { calls.push(command); return { Credentials: {
            AccessKeyId: "example-key", SecretAccessKey: "example-secret", SessionToken: "example-token", Expiration: grant.expiresAt
        } }; } },
        iam: { send: async command => { calls.push(command); } }
    });
    const result = await tokens.issue(grant);
    await tokens.revoke(grant);
    assert.equal(result.sessionToken, "example-token");
    assert.equal(calls[0].input.DurationSeconds, 900);
    assert.equal(calls[0].input.Policy, sessionPolicy(grant));
    assert.equal(calls[0].input.RoleSessionName, grant.sessionName);
    assert.equal(calls[1].input.RoleName, "PatientPathAccess");
    assert.equal(JSON.parse(calls[1].input.PolicyDocument).Statement[0].Condition.StringLike["aws:userid"], `*:${grant.sessionName}`);
});

test("an expired grant's deny policy can be removed by repeating revoke", async () => {
    let command;
    const tokens = createTokens(config, { iam: { send: async input => { command = input; } } });
    await tokens.revoke({ ...grant, expiresAt: new Date(0) });
    assert.equal(command.constructor.name, "DeleteRolePolicyCommand");
    assert.equal(command.input.PolicyName, `PatientPathRevoke-${grant.grantId}`);
});
