-- Add CUC / SEPS accounting configuration columns to loan_products
-- and lock opening deposit ($10.00) on AH-BASICA via min_balance.
-- Idempotent and safe for production (does NOT modify rates, terms, or amounts).

ALTER TABLE "loan_products"
  ADD COLUMN IF NOT EXISTS "accounting_portfolio" TEXT,
  ADD COLUMN IF NOT EXISTS "accounting_overdue" TEXT,
  ADD COLUMN IF NOT EXISTS "accounting_interest_income" TEXT,
  ADD COLUMN IF NOT EXISTS "accounting_late_fee_income" TEXT,
  ADD COLUMN IF NOT EXISTS "accounting_provision" TEXT;

UPDATE "loan_products"
SET
  "accounting_portfolio" = '130110 - Microcrédito por Vencer',
  "accounting_overdue" = '130210 - Microcrédito Vencido',
  "accounting_interest_income" = '510105 - Intereses Ganados sobre Cartera',
  "accounting_late_fee_income" = '510110 - Intereses por Mora',
  "accounting_provision" = '139905 - Provisión de Cartera',
  "updated_at" = NOW()
WHERE "code" = 'MICRO-01';

UPDATE "loan_products"
SET
  "accounting_portfolio" = '130105 - Cartera de Consumo por Vencer',
  "accounting_overdue" = '130205 - Cartera de Consumo Vencida',
  "accounting_interest_income" = '510105 - Intereses Ganados sobre Cartera',
  "accounting_late_fee_income" = '510110 - Intereses por Mora',
  "accounting_provision" = '139905 - Provisión de Cartera',
  "updated_at" = NOW()
WHERE "code" IN ('CONSUMO-01', 'EMERGENTE-01');

-- Opening deposit ($10.00) on Ahorro Capital de Trabajo stays blocked until account closure
UPDATE "financial_products"
SET
  "min_balance" = 10.00,
  "updated_at" = NOW()
WHERE "code" = 'AH-BASICA';
