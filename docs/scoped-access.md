# Scoped record access

The two tickets are implemented by:

- `POST /api/access/grant`: issue a read-only, 15-minute token for selected referral records.
- `POST /api/access/:grantId/revoke`: revoke the grant and invalidate its access.

The referring provider must have `access:grant` / `access:revoke`. Active patient
consent is required, and every selected record must belong to that patient and
referral. Only one unexpired active grant per referral is allowed. Grants and
revocations are audited. Repeating revoke preserves the original timestamp.

## Local setup

From `backend`, with PostgreSQL running:

```powershell
npm install
npx prisma migrate deploy --config prisma7.config.ts
npx prisma generate --config prisma7.config.ts
npm run seed
npm start
```

Use Node 22.18+ as described in the main README. On Node 22.13, temporarily use
`node --experimental-strip-types src/server.js`. Set `ACCESS_BACKEND=local` in
`.env` (the default). The existing `FILE_ENCRYPTION_KEY` is needed for file uploads;
there is no separate access-token encryption key. Keys already configured locally
were preserved. The follow-up migration invalidates local tokens issued by the
earlier implementation, which must be reissued.

## API demonstration

Use a referral with a patient portal account, referring provider, and receiving
provider. The earlier local demo referral, if already seeded, is
`00000000-0000-4000-8000-000000000070`, with `test.patient@patientpath.dev`,
`test.provider@patientpath.dev`, and `test.specialist@patientpath.dev` respectively.
These extra demo fixtures are no longer automatically created.

1. As the patient, call `POST /api/consents/grant` with `{ "referralId": "<uuid>" }`.
2. As the referring provider, upload a synthetic file to `POST /api/upload` with
   multipart fields `file` and `referralId`. This returns a `recordId` and attaches
   the record to the referral. Uploads without `referralId` retain the original UI
   behavior but cannot be shared until associated with a record.
3. As that provider, issue the grant:

   ```json
   { "referralId": "<uuid>", "recordIds": ["<recordId>"] }
   ```

   The `201` response contains `grant` metadata and `credentials`. Credentials are
   returned **once to the authorized granting provider** for delivery to the
   recipient. They cannot be retrieved later; revoke and reissue if lost. Do not
   log them. Local mode stores only a SHA-256 hash of a random 256-bit token.
4. As the receiving provider, call
   `GET /api/access/<grantId>/records/<recordId>` with
   `Authorization: Bearer <credentials.token>`. This checks authenticated identity,
   token, record scope, consent, expiration, and revocation before returning bytes.
5. As the granting provider, call `POST /api/access/<grantId>/revoke`. Reusing the
   local token now returns `403`. The patient can instead withdraw consent through
   `POST /api/consents/<consentId>/revoke`, disabling all linked grants.

Local requests use the existing `x-dev-user` header to select a seeded account.
Production authentication is still separate unfinished work. Local tokens are
disabled in production and **are not AWS IAM credentials**. The existing patient
portal's demo cards are not wired to these endpoints.

## AWS mode

Actual scoped IAM credentials are supported through STS `AssumeRole`. Set
`ACCESS_BACKEND=aws`, `AWS_REGION`, `ACCESS_S3_BUCKET`, and `ACCESS_ROLE_ARN` to an
existing private bucket and dedicated IAM role. The backend uses the SDK's default
AWS credential chain. No cloud resources are created by this implementation.

The backend needs `sts:AssumeRole`, `iam:PutRolePolicy`, and `iam:DeleteRolePolicy`
on that role, plus `s3:PutObject` / `s3:DeleteObject` on the bucket's `records/*`
prefix. The dedicated role must trust the backend and allow only `s3:GetObject`
on that prefix. Block public bucket access; do not add resource-policy permissions
that bypass session scope. AWS uploads use SSE-S3 encryption at rest.

The grant response contains `accessKeyId`, `secretAccessKey`, `sessionToken`,
`expiration`, and the selected object keys. Use these credentials with S3 directly;
the backend stores no AWS credential secrets. These are bearer credentials: the
granting provider must share them only with the designated receiving provider.
The session policy permits only selected object reads until a fixed deadline.
See [AWS AssumeRole](https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html).

Revocation attaches an explicit deny for the grant's unique AWS session. A `202`
means AWS accepted the policy but it may still be propagating. A `503` means the
AWS update failed: **repeat the revoke request**. No background worker or automatic
retry service is involved. Application access is disabled immediately. See
[AWS session revocation](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp_control-access_disable-perms.html).

After expiration, repeat revoke to delete that grant's deny policy, or delete it
manually. Do this between demos to avoid IAM inline-policy size limits. The fixed
15-minute deadline also bounds any STS session whose response was lost. Downloads
already made cannot be recalled. Direct S3 reads are not recorded in the app's
audit log; AWS logging would be separate infrastructure.

AWS code has automated tests with mocked SDK transport; live AWS testing remains
pending because the team has not confirmed an account.

## Tests

`npm test` checks local token generation and AWS scope/revocation commands.
`npm run test:access` runs five integration tests against the real Express routes,
Prisma, and PostgreSQL. Supply a separate local database ending in `_test`:

```powershell
# The test container from the earlier implementation can be reused:
docker start patientpath-access-tests
$env:TEST_DATABASE_URL = 'postgresql://patientpath:access-test-only@127.0.0.1:55439/patientpath_access_test?schema=public'
$env:DATABASE_URL = $env:TEST_DATABASE_URL
npx prisma migrate deploy --config prisma7.config.ts
npm run test:access
Remove-Item Env:DATABASE_URL
Remove-Item Env:TEST_DATABASE_URL
```

Tests cover granting, scoped reading, revocation, consent, expiration, unauthorized
requests, duplicate grants, and manual retry after AWS failure. They clean up only
their own synthetic fixtures.
