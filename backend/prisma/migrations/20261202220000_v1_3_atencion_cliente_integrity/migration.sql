-- CreateEnum
CREATE TYPE "IdentificationType" AS ENUM ('CEDULA', 'RUC', 'PASAPORTE');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- Normalize legacy identification_type values before enum cast
UPDATE "clients"
SET "identification_type" = CASE
  WHEN UPPER(TRIM("identification_type")) IN ('CEDULA', 'CÉDULA', 'CI') THEN 'CEDULA'
  WHEN UPPER(TRIM("identification_type")) = 'RUC' THEN 'RUC'
  ELSE 'PASAPORTE'
END;

ALTER TABLE "clients"
  ALTER COLUMN "identification_type" TYPE "IdentificationType"
  USING ("identification_type"::"IdentificationType");

-- Add dedicated legal entity and audit fields on clients
ALTER TABLE "clients"
  ADD COLUMN "trade_name" TEXT,
  ADD COLUMN "legal_representative_name" TEXT,
  ADD COLUMN "legal_representative_id" TEXT,
  ADD COLUMN "created_by_id" TEXT,
  ADD COLUMN "updated_by_id" TEXT;

-- Normalize financial_products.status before enum cast
UPDATE "financial_products"
SET "status" = CASE
  WHEN UPPER(TRIM("status")) = 'INACTIVE' THEN 'INACTIVE'
  ELSE 'ACTIVE'
END;

ALTER TABLE "financial_products"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "ProductStatus" USING ("status"::"ProductStatus"),
  ALTER COLUMN "status" SET DEFAULT 'ACTIVE';

-- Ensure every legacy account has a valid product_id before enforcing NOT NULL
INSERT INTO "financial_products" (
  "id", "code", "name", "type", "interest_rate", "interest_periodicity",
  "min_opening_amount", "min_balance", "accounting_account",
  "accounting_interest", "accounting_cash", "status", "created_at", "updated_at"
)
SELECT
  gen_random_uuid()::text, 'AH-BASICA', 'Cuenta de Ahorros Básica', 'SAVINGS',
  2.50, 'MENSUAL', 10.00, 5.00, '210101 - Depósitos de Ahorro',
  '510201 - Gastos por Intereses de Ahorro', '110101 - Caja General',
  'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "financial_products" WHERE "code" = 'AH-BASICA');

UPDATE "accounts"
SET "product_id" = (SELECT "id" FROM "financial_products" WHERE "code" = 'AH-BASICA' LIMIT 1)
WHERE "product_id" IS NULL;

-- Add audit fields and enforce required product_id on accounts
ALTER TABLE "accounts"
  DROP CONSTRAINT IF EXISTS "accounts_product_id_fkey",
  ALTER COLUMN "product_id" SET NOT NULL,
  ADD COLUMN "status_changed_at" TIMESTAMP(3),
  ADD COLUMN "status_changed_by" TEXT,
  ADD COLUMN "created_by_id" TEXT,
  ADD COLUMN "updated_by_id" TEXT;

-- AddForeignKey
ALTER TABLE "clients" ADD CONSTRAINT "clients_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "clients" ADD CONSTRAINT "clients_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "financial_products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Atomic PostgreSQL sequences for member codes and account numbers
CREATE SEQUENCE IF NOT EXISTS client_member_code_seq START WITH 1 INCREMENT BY 1;
SELECT setval(
  'client_member_code_seq',
  GREATEST(
    COALESCE((SELECT MAX(CAST(SUBSTRING("member_code" FROM 5) AS BIGINT)) FROM "clients" WHERE "member_code" ~ '^SOC-[0-9]+$'), 0),
    (SELECT COUNT(*) FROM "clients")
  ) + 1,
  false
);

CREATE SEQUENCE IF NOT EXISTS account_number_seq START WITH 1 INCREMENT BY 1;
SELECT setval(
  'account_number_seq',
  GREATEST(
    COALESCE((SELECT MAX(CAST(SUBSTRING("account_number" FROM 5) AS BIGINT)) FROM "accounts" WHERE "account_number" ~ '^2101[0-9]+$'), 0),
    (SELECT COUNT(*) FROM "accounts")
  ) + 1,
  false
);

-- Enforce at most one OPEN cash register per user at database level
CREATE UNIQUE INDEX IF NOT EXISTS "cash_registers_one_open_per_user_idx"
  ON "cash_registers" ("user_id")
  WHERE "status" = 'OPEN';
