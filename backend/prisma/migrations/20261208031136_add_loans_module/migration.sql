-- CreateEnum
CREATE TYPE "AmortizationMethod" AS ENUM ('FRENCH', 'GERMAN');

-- CreateEnum
CREATE TYPE "LoanFrequency" AS ENUM ('MONTHLY', 'BIWEEKLY', 'WEEKLY');

-- CreateEnum
CREATE TYPE "LoanStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'ACTIVE', 'OVERDUE', 'PAID_OFF', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DisbursementMethod" AS ENUM ('ACCOUNT_CREDIT', 'CASH');

-- CreateEnum
CREATE TYPE "InstallmentStatus" AS ENUM ('PENDING', 'PARTIAL', 'PAID', 'OVERDUE');

-- CreateEnum
CREATE TYPE "LoanPaymentMethod" AS ENUM ('CASH', 'ACCOUNT_DEBIT');

-- CreateTable
CREATE TABLE "loan_products" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "min_amount" DECIMAL(12,2) NOT NULL,
    "max_amount" DECIMAL(12,2) NOT NULL,
    "min_term_months" INTEGER NOT NULL,
    "max_term_months" INTEGER NOT NULL,
    "interest_rate" DECIMAL(5,2) NOT NULL,
    "late_fee_rate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "grace_days" INTEGER NOT NULL DEFAULT 0,
    "default_amortization_method" "AmortizationMethod" NOT NULL DEFAULT 'FRENCH',
    "min_contribution_ratio" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "status" "ProductStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loan_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loans" (
    "id" TEXT NOT NULL,
    "loan_number" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "disbursement_account_id" TEXT,
    "disbursement_cash_register_id" TEXT,
    "principal_amount" DECIMAL(12,2) NOT NULL,
    "interest_rate" DECIMAL(5,2) NOT NULL,
    "late_fee_rate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "grace_days" INTEGER NOT NULL DEFAULT 0,
    "term_count" INTEGER NOT NULL,
    "frequency" "LoanFrequency" NOT NULL DEFAULT 'MONTHLY',
    "amortization_method" "AmortizationMethod" NOT NULL DEFAULT 'FRENCH',
    "total_interest" DECIMAL(12,2) NOT NULL,
    "total_payable" DECIMAL(12,2) NOT NULL,
    "outstanding_principal" DECIMAL(12,2) NOT NULL,
    "disbursement_method" "DisbursementMethod" NOT NULL DEFAULT 'ACCOUNT_CREDIT',
    "purpose" TEXT,
    "observations" TEXT,
    "status" "LoanStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "rejection_reason" TEXT,
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approved_at" TIMESTAMP(3),
    "approved_by_id" TEXT,
    "disbursed_at" TIMESTAMP(3),
    "disbursed_by_id" TEXT,
    "first_payment_date" TIMESTAMP(3),
    "closed_at" TIMESTAMP(3),
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loan_installments" (
    "id" TEXT NOT NULL,
    "loan_id" TEXT NOT NULL,
    "installment_number" INTEGER NOT NULL,
    "due_date" TIMESTAMP(3) NOT NULL,
    "principal_amount" DECIMAL(12,2) NOT NULL,
    "interest_amount" DECIMAL(12,2) NOT NULL,
    "total_amount" DECIMAL(12,2) NOT NULL,
    "remaining_balance" DECIMAL(12,2) NOT NULL,
    "paid_principal" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "paid_interest" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "paid_late_fee" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "late_fee_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" "InstallmentStatus" NOT NULL DEFAULT 'PENDING',
    "paid_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loan_installments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loan_payments" (
    "id" TEXT NOT NULL,
    "receipt_number" TEXT NOT NULL,
    "loan_id" TEXT NOT NULL,
    "cash_register_id" TEXT,
    "user_id" TEXT NOT NULL,
    "payment_method" "LoanPaymentMethod" NOT NULL DEFAULT 'CASH',
    "total_amount" DECIMAL(12,2) NOT NULL,
    "principal_paid" DECIMAL(12,2) NOT NULL,
    "interest_paid" DECIMAL(12,2) NOT NULL,
    "late_fee_paid" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "payment_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "observations" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loan_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loan_payment_allocations" (
    "id" TEXT NOT NULL,
    "payment_id" TEXT NOT NULL,
    "installment_id" TEXT NOT NULL,
    "principal_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "interest_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "late_fee_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,

    CONSTRAINT "loan_payment_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loan_guarantors" (
    "id" TEXT NOT NULL,
    "loan_id" TEXT NOT NULL,
    "client_id" TEXT,
    "full_name" TEXT NOT NULL,
    "identification_number" TEXT NOT NULL,
    "phone" TEXT,
    "relationship" TEXT NOT NULL,
    "monthly_income" DECIMAL(12,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loan_guarantors_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "loan_products_code_key" ON "loan_products"("code");

-- CreateIndex
CREATE UNIQUE INDEX "loans_loan_number_key" ON "loans"("loan_number");

-- CreateIndex
CREATE INDEX "loans_client_id_idx" ON "loans"("client_id");

-- CreateIndex
CREATE INDEX "loans_product_id_idx" ON "loans"("product_id");

-- CreateIndex
CREATE INDEX "loans_status_idx" ON "loans"("status");

-- CreateIndex
CREATE INDEX "loans_loan_number_idx" ON "loans"("loan_number");

-- CreateIndex
CREATE INDEX "loan_installments_loan_id_idx" ON "loan_installments"("loan_id");

-- CreateIndex
CREATE INDEX "loan_installments_due_date_idx" ON "loan_installments"("due_date");

-- CreateIndex
CREATE INDEX "loan_installments_status_idx" ON "loan_installments"("status");

-- CreateIndex
CREATE UNIQUE INDEX "loan_installments_loan_id_installment_number_key" ON "loan_installments"("loan_id", "installment_number");

-- CreateIndex
CREATE UNIQUE INDEX "loan_payments_receipt_number_key" ON "loan_payments"("receipt_number");

-- CreateIndex
CREATE INDEX "loan_payments_loan_id_idx" ON "loan_payments"("loan_id");

-- CreateIndex
CREATE INDEX "loan_payments_cash_register_id_idx" ON "loan_payments"("cash_register_id");

-- CreateIndex
CREATE INDEX "loan_payments_payment_date_idx" ON "loan_payments"("payment_date");

-- CreateIndex
CREATE INDEX "loan_payment_allocations_payment_id_idx" ON "loan_payment_allocations"("payment_id");

-- CreateIndex
CREATE INDEX "loan_payment_allocations_installment_id_idx" ON "loan_payment_allocations"("installment_id");

-- CreateIndex
CREATE INDEX "loan_guarantors_loan_id_idx" ON "loan_guarantors"("loan_id");

-- AddForeignKey
ALTER TABLE "loans" ADD CONSTRAINT "loans_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loans" ADD CONSTRAINT "loans_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "loan_products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loans" ADD CONSTRAINT "loans_disbursement_account_id_fkey" FOREIGN KEY ("disbursement_account_id") REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loans" ADD CONSTRAINT "loans_disbursement_cash_register_id_fkey" FOREIGN KEY ("disbursement_cash_register_id") REFERENCES "cash_registers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loans" ADD CONSTRAINT "loans_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loans" ADD CONSTRAINT "loans_disbursed_by_id_fkey" FOREIGN KEY ("disbursed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loans" ADD CONSTRAINT "loans_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_installments" ADD CONSTRAINT "loan_installments_loan_id_fkey" FOREIGN KEY ("loan_id") REFERENCES "loans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_payments" ADD CONSTRAINT "loan_payments_loan_id_fkey" FOREIGN KEY ("loan_id") REFERENCES "loans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_payments" ADD CONSTRAINT "loan_payments_cash_register_id_fkey" FOREIGN KEY ("cash_register_id") REFERENCES "cash_registers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_payments" ADD CONSTRAINT "loan_payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_payment_allocations" ADD CONSTRAINT "loan_payment_allocations_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "loan_payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_payment_allocations" ADD CONSTRAINT "loan_payment_allocations_installment_id_fkey" FOREIGN KEY ("installment_id") REFERENCES "loan_installments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_guarantors" ADD CONSTRAINT "loan_guarantors_loan_id_fkey" FOREIGN KEY ("loan_id") REFERENCES "loans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_guarantors" ADD CONSTRAINT "loan_guarantors_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;
