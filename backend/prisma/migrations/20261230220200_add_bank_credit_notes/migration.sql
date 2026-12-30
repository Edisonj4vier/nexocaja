-- CreateTable
CREATE TABLE "bank_credit_notes" (
    "id" TEXT NOT NULL,
    "document_number" TEXT NOT NULL,
    "bank_account_id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "movement_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "transaction_date" TIMESTAMP(3) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bank_credit_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bank_credit_notes_document_number_key" ON "bank_credit_notes"("document_number");

-- CreateIndex
CREATE UNIQUE INDEX "bank_credit_notes_movement_id_key" ON "bank_credit_notes"("movement_id");

-- CreateIndex
CREATE INDEX "bank_credit_notes_bank_account_id_idx" ON "bank_credit_notes"("bank_account_id");

-- CreateIndex
CREATE INDEX "bank_credit_notes_account_id_idx" ON "bank_credit_notes"("account_id");

-- CreateIndex
CREATE INDEX "bank_credit_notes_transaction_date_idx" ON "bank_credit_notes"("transaction_date");

-- AddForeignKey
ALTER TABLE "bank_credit_notes" ADD CONSTRAINT "bank_credit_notes_bank_account_id_fkey" FOREIGN KEY ("bank_account_id") REFERENCES "accounting_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bank_credit_notes" ADD CONSTRAINT "bank_credit_notes_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bank_credit_notes" ADD CONSTRAINT "bank_credit_notes_movement_id_fkey" FOREIGN KEY ("movement_id") REFERENCES "movements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bank_credit_notes" ADD CONSTRAINT "bank_credit_notes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Seed 11032005 (Cooperativa Chibuleo) idempotently so production does not need shell/seed
UPDATE "accounting_accounts"
SET "is_detail" = false, "allow_manual" = false, "updated_at" = CURRENT_TIMESTAMP
WHERE "code" = '110320';

INSERT INTO "accounting_accounts" (
    "id", "code", "name", "type", "level", "parent_id", "is_detail", "allow_manual", "is_active", "created_at", "updated_at"
)
SELECT
    gen_random_uuid()::text,
    '11032005',
    'COOPERATIVA CHIBULEO LTDA - CTA AHORRO CORPORATIVO N° 6000500000-37',
    'ASSET'::"AccountingAccountType",
    5,
    p."id",
    true,
    true,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "accounting_accounts" p
WHERE p."code" = '110320'
ON CONFLICT ("code") DO UPDATE SET
    "name" = EXCLUDED."name",
    "level" = EXCLUDED."level",
    "parent_id" = EXCLUDED."parent_id",
    "is_detail" = true,
    "allow_manual" = true,
    "is_active" = true,
    "updated_at" = CURRENT_TIMESTAMP;

