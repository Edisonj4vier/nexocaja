-- CreateEnum
CREATE TYPE "PersonType" AS ENUM ('NATURAL', 'LEGAL');

-- CreateEnum
CREATE TYPE "ProductType" AS ENUM ('SAVINGS', 'PROGRAMMED_SAVINGS', 'TERM_DEPOSIT', 'CONTRIBUTION');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AccountStatus" ADD VALUE 'BLOCKED';
ALTER TYPE "AccountStatus" ADD VALUE 'CLOSED';
ALTER TYPE "AccountStatus" ADD VALUE 'FROZEN';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ClientStatus" ADD VALUE 'BLOCKED';
ALTER TYPE "ClientStatus" ADD VALUE 'SUSPENDED';

-- AlterTable
ALTER TABLE "accounts" ADD COLUMN     "agency" TEXT DEFAULT 'Matriz',
ADD COLUMN     "closed_at" TIMESTAMP(3),
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'USD',
ADD COLUMN     "interest_rate" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN     "opening_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "product_id" TEXT,
ADD COLUMN     "status_reason" TEXT;

-- AlterTable
ALTER TABLE "clients" ADD COLUMN     "address_reference" TEXT,
ADD COLUMN     "affiliation_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "agency" TEXT DEFAULT 'Matriz',
ADD COLUMN     "city" TEXT,
ADD COLUMN     "economic_activity" TEXT,
ADD COLUMN     "emergency_contact_name" TEXT,
ADD COLUMN     "emergency_contact_phone" TEXT,
ADD COLUMN     "emergency_contact_relationship" TEXT,
ADD COLUMN     "employer_company" TEXT,
ADD COLUMN     "gender" TEXT,
ADD COLUMN     "marital_status" TEXT,
ADD COLUMN     "member_code" TEXT,
ADD COLUMN     "member_type" TEXT NOT NULL DEFAULT 'ACTIVO',
ADD COLUMN     "monthly_income" DECIMAL(12,2),
ADD COLUMN     "nationality" TEXT DEFAULT 'Ecuatoriana',
ADD COLUMN     "occupation" TEXT,
ADD COLUMN     "parish" TEXT,
ADD COLUMN     "person_type" "PersonType" NOT NULL DEFAULT 'NATURAL',
ADD COLUMN     "profession" TEXT,
ADD COLUMN     "province" TEXT,
ADD COLUMN     "secondary_phone" TEXT,
ADD COLUMN     "status_changed_at" TIMESTAMP(3),
ADD COLUMN     "status_changed_by" TEXT,
ADD COLUMN     "status_reason" TEXT,
ADD COLUMN     "total_contributions" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "work_address" TEXT;

-- CreateTable
CREATE TABLE "financial_products" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "ProductType" NOT NULL DEFAULT 'SAVINGS',
    "interest_rate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "interest_periodicity" TEXT NOT NULL DEFAULT 'MENSUAL',
    "min_opening_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "min_balance" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "accounting_account" TEXT,
    "accounting_interest" TEXT,
    "accounting_cash" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "financial_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "beneficiaries" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "identification_number" TEXT,
    "relationship" TEXT NOT NULL,
    "percentage" DECIMAL(5,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "beneficiaries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "financial_products_code_key" ON "financial_products"("code");

-- CreateIndex
CREATE INDEX "beneficiaries_account_id_idx" ON "beneficiaries"("account_id");

-- CreateIndex
CREATE INDEX "accounts_product_id_idx" ON "accounts"("product_id");

-- CreateIndex
CREATE UNIQUE INDEX "clients_member_code_key" ON "clients"("member_code");

-- CreateIndex
CREATE INDEX "clients_member_code_idx" ON "clients"("member_code");

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "financial_products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "beneficiaries" ADD CONSTRAINT "beneficiaries_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
