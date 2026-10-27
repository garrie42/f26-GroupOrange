-- CreateEnum
CREATE TYPE "access_grant_status" AS ENUM ('ISSUING', 'ACTIVE', 'REVOKED', 'EXPIRED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "audit_action_type" ADD VALUE 'ACCESS_GRANT';
ALTER TYPE "audit_action_type" ADD VALUE 'ACCESS_REVOKE';
ALTER TYPE "audit_action_type" ADD VALUE 'ACCESS_CREDENTIALS_READ';

-- AlterTable
ALTER TABLE "records" ADD COLUMN     "storage_backend" VARCHAR(10),
ADD COLUMN     "storage_key" VARCHAR(255);

-- AlterTable
ALTER TABLE "audit_logs" ADD COLUMN     "resource_id" UUID;

-- CreateTable
CREATE TABLE "access_grants" (
    "grant_id" UUID NOT NULL,
    "referral_id" UUID NOT NULL,
    "consent_id" UUID NOT NULL,
    "granted_by" UUID NOT NULL,
    "recipient_id" UUID NOT NULL,
    "status" "access_grant_status" NOT NULL DEFAULT 'ISSUING',
    "backend" VARCHAR(10) NOT NULL,
    "role_arn" VARCHAR(255),
    "bucket" VARCHAR(63),
    "session_name" VARCHAR(64) NOT NULL,
    "credential_ciphertext" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "deny_submitted_at" TIMESTAMPTZ(6),
    "deny_cleaned_at" TIMESTAMPTZ(6),

    CONSTRAINT "access_grants_pkey" PRIMARY KEY ("grant_id")
);

-- CreateTable
CREATE TABLE "access_grant_records" (
    "grant_id" UUID NOT NULL,
    "record_id" UUID NOT NULL,
    "storage_key" VARCHAR(255) NOT NULL,

    CONSTRAINT "access_grant_records_pkey" PRIMARY KEY ("grant_id","record_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "access_grants_session_name_key" ON "access_grants"("session_name");

-- CreateIndex
CREATE INDEX "access_grants_status_expires_at_idx" ON "access_grants"("status", "expires_at");

-- CreateIndex
CREATE INDEX "access_grants_consent_id_idx" ON "access_grants"("consent_id");

-- CreateIndex
CREATE INDEX "access_grants_recipient_id_created_at_idx" ON "access_grants"("recipient_id", "created_at");

-- CreateIndex
CREATE INDEX "access_grants_granted_by_created_at_idx" ON "access_grants"("granted_by", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "records_storage_key_key" ON "records"("storage_key");

-- AddForeignKey
ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_referral_id_fkey" FOREIGN KEY ("referral_id") REFERENCES "referrals"("referral_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_consent_id_fkey" FOREIGN KEY ("consent_id") REFERENCES "consent"("consent_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_granted_by_fkey" FOREIGN KEY ("granted_by") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_grant_records" ADD CONSTRAINT "access_grant_records_grant_id_fkey" FOREIGN KEY ("grant_id") REFERENCES "access_grants"("grant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_grant_records" ADD CONSTRAINT "access_grant_records_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "records"("record_id") ON DELETE RESTRICT ON UPDATE CASCADE;
