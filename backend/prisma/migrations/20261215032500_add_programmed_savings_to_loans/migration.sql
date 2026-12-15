-- AlterTable
ALTER TABLE "loan_products" ADD COLUMN "programmed_savings_amount" DECIMAL(12,2) NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "loans" ADD COLUMN "programmed_savings_amount" DECIMAL(12,2) NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "loan_installments"
  ADD COLUMN "programmed_savings_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN "paid_programmed_savings" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "loan_payments" ADD COLUMN "programmed_savings_paid" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "loan_payment_allocations" ADD COLUMN "programmed_savings_amount" DECIMAL(12,2) NOT NULL DEFAULT 0;
