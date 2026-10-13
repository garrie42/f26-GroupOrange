-- CreateEnum
CREATE TYPE "referral_alert_type" AS ENUM ('STALE', 'ESCALATED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "audit_action_type" ADD VALUE 'REFERRAL_STALE';
ALTER TYPE "audit_action_type" ADD VALUE 'REFERRAL_ESCALATED';

-- CreateTable
CREATE TABLE "referral_alerts" (
    "alert_id" UUID NOT NULL,
    "referral_id" UUID NOT NULL,
    "alert_type" "referral_alert_type" NOT NULL,
    "fired_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "referral_alerts_pkey" PRIMARY KEY ("alert_id")
);

-- CreateIndex
CREATE INDEX "referral_alerts_alert_type_fired_at_idx" ON "referral_alerts"("alert_type", "fired_at");

-- CreateIndex
CREATE UNIQUE INDEX "referral_alerts_referral_id_alert_type_key" ON "referral_alerts"("referral_id", "alert_type");

-- AddForeignKey
ALTER TABLE "referral_alerts" ADD CONSTRAINT "referral_alerts_referral_id_fkey" FOREIGN KEY ("referral_id") REFERENCES "referrals"("referral_id") ON DELETE CASCADE ON UPDATE CASCADE;
