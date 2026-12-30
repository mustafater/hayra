-- The dispatch country is campaign metadata, never the donor's location.
BEGIN;
ALTER TABLE "Campaign" ADD COLUMN IF NOT EXISTS "dispatchCountry" TEXT;
ALTER TABLE "Donation" ADD COLUMN IF NOT EXISTS "dispatchCountry" TEXT;
ALTER TABLE "Escrow" ADD COLUMN IF NOT EXISTS "dispatchCountry" TEXT;
COMMIT;
