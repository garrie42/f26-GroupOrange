-- The earlier migration has already been applied locally; keep its history.
-- Local tokens from the old encrypted-envelope implementation must be reissued.
UPDATE "access_grants"
SET "status" = 'REVOKED', "revoked_at" = COALESCE("revoked_at", CURRENT_TIMESTAMP)
WHERE ("backend" = 'local' AND "status" = 'ACTIVE') OR "status" = 'ISSUING';

ALTER TABLE "access_grants"
    ADD COLUMN "token_hash" VARCHAR(64),
    DROP COLUMN "credential_ciphertext",
    DROP COLUMN "deny_cleaned_at",
    ALTER COLUMN "status" SET DEFAULT 'ACTIVE';
