-- AlterEnum
ALTER TYPE "MovementType" ADD VALUE 'LOAN_DISBURSEMENT';

-- DropForeignKey
ALTER TABLE "public"."movements" DROP CONSTRAINT "movements_cash_register_id_fkey";

-- AlterTable
ALTER TABLE "movements" ALTER COLUMN "cash_register_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "movements" ADD CONSTRAINT "movements_cash_register_id_fkey" FOREIGN KEY ("cash_register_id") REFERENCES "cash_registers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
