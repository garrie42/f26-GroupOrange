# Database support and referral automation: lab submission notes

## Submission summary

PatientPath stores referrals and automation alerts in PostgreSQL 17. Prisma 7 defines the database in `backend/prisma/schema.prisma`, and committed migrations create the tables and indexes. The backend starts a recurring job that checks `PENDING` and `IN_REVIEW` referrals for inactivity. It creates a `STALE` alert after 48 hours and an `ESCALATED` alert after 72 hours, with matching audit events. The scheduler's timestamp filter is `referrals.last_activity_at <= cutoff`; the committed `(status, last_activity_at)` index matches that query. A unique `(referral_id, alert_type)` index prevents duplicate alerts. The job writes alert rows, not email or text notifications.

## Database and index confirmation

The development database is configured by `backend/docker-compose.yml`. `backend/prisma7.config.ts` reads `DATABASE_URL` for Prisma, and `backend/src/lib/prisma.js` uses the PostgreSQL driver adapter. `setup.ps1` and `update.ps1` apply migrations with `prisma migrate deploy` and regenerate the Prisma client. The initial migration creates the referral timestamp index; the `20261013195440_referral_alerts` migration adds the alert table, its indexes, and the new audit action values.

| Actual scheduler operation | Committed database support | Why it matches |
| --- | --- | --- |
| Find `PENDING` or `IN_REVIEW` referrals whose `last_activity_at` is at or before the 48-hour or 72-hour cutoff | `referrals_status_last_activity_at_idx` on `(status, last_activity_at)` | The job filters on `status IN (...)` and `lastActivityAt <= cutoff`. Both passes use this index shape. |
| Exclude referrals that already have the alert type being checked | Unique `referral_alerts_referral_id_alert_type_key` on `(referral_id, alert_type)` | Supports the per-referral/per-type existence check and enforces at most one alert of each type, even when runs overlap. |
| Insert a `STALE` or `ESCALATED` alert with its time | `referral_alerts.fired_at` is `TIMESTAMPTZ(6)`; `referral_alerts_alert_type_fired_at_idx` is on `(alert_type, fired_at)` | Stores when an alert fired and supports later searches by type and time. The scheduler does not use this time index to find due referrals. |
| Insert an audit event for each newly created alert | `audit_logs.timestamp` is `TIMESTAMPTZ(6)` with `audit_logs_timestamp_idx` | Records alert time. The scheduler writes audit rows; it does not query them to decide eligibility. |

`referrals.created_at` and `referral_status_history.changed_at` are also indexed, but this scheduler does not filter on either column. `records.upload_date` and consent timestamps are not part of its queries. These claims describe the committed schema and SQL migrations; PostgreSQL may still choose a different query plan depending on table size and statistics.

## How the automation runs

1. `backend/src/server.js` starts the job after the HTTP server begins listening. `node-cron` runs it every five minutes by default. `REFERRAL_AUTOMATION_ENABLED=false` disables the scheduled job.
2. Each pass computes cutoffs from the current time and reads referrals in `PENDING` or `IN_REVIEW` with `lastActivityAt` at or before the cutoff. Prisma's `@updatedAt` updates this timestamp when a referral row is changed through Prisma. The job does not update referrals, so creating an alert does not reset the inactivity clock.
3. The 48-hour `STALE` pass runs before the 72-hour `ESCALATED` pass. A referral already idle for more than 72 hours can receive both alerts in the same run.
4. For each newly inserted `referral_alerts` row, the job inserts a `REFERRAL_STALE` or `REFERRAL_ESCALATED` audit row in the same transaction. The unique alert key and `skipDuplicates` keep repeated runs from creating another alert of the same type for that referral. Accepted and complete referrals are excluded.
5. The job creates database alerts and console output. The current code does not send email, SMS, or WebSocket notifications for these alerts, and it does not change a referral's status. An alert type fires at most once per referral over its lifetime, including after later activity.

The defaults are 2,880 minutes (48 hours), 4,320 minutes (72 hours), and `*/5 * * * *`. `backend/.env.example` documents optional settings and shorter demo values. The `automation:run` package script runs one pass immediately. The `check:automation` script tests the thresholds and duplicate prevention with temporary referrals.

## Verification

Prisma reported the database schema up to date with both migrations applied. A PostgreSQL `pg_indexes` query confirmed the `(status, last_activity_at)`, unique `(referral_id, alert_type)`, and `(alert_type, fired_at)` indexes. The automation check passed its configuration and behavior checks: 49 hours of inactivity produced a stale alert, 73 hours produced both alert types, recently active, `ACCEPTED`, and `COMPLETE` referrals were excluded, audit rows matched new alerts, and a second run did not create duplicates. The job did not change `last_activity_at`.
