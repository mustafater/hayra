-- Nullable snapshots. Existing records retain unknown destinations.
BEGIN;
ALTER TABLE "Campaign" ADD COLUMN IF NOT EXISTS "country" TEXT;
ALTER TABLE "Donation" ADD COLUMN IF NOT EXISTS "country" TEXT;
ALTER TABLE "Escrow" ADD COLUMN IF NOT EXISTS "country" TEXT;
COMMIT;
