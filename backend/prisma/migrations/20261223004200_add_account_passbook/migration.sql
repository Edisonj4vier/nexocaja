-- Add passbook tracking fields to accounts
ALTER TABLE "accounts"
  ADD COLUMN IF NOT EXISTS "passbook_number" TEXT,
  ADD COLUMN IF NOT EXISTS "passbook_issued_at" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "accounts_passbook_number_key"
  ON "accounts"("passbook_number");

-- Atomic PostgreSQL sequence for savings passbook numbers
CREATE SEQUENCE IF NOT EXISTS passbook_number_seq START WITH 1 INCREMENT BY 1;
