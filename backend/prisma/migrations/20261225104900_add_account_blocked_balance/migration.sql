-- Add blocked_balance to accounts to separate:
--   Saldo Contable   = balance
--   Saldo Bloqueado  = blocked_balance
--   Saldo Disponible = GREATEST(0, balance - blocked_balance)
-- Idempotent and safe for production (Neon).

ALTER TABLE "accounts"
  ADD COLUMN IF NOT EXISTS "blocked_balance" DECIMAL(12, 2) NOT NULL DEFAULT 0;

-- Backfill existing CONTRIBUTION (Certificado de Aportación) accounts:
-- 100% of balance stays blocked as capital social until account closure.
UPDATE "accounts" a
SET "blocked_balance" = a."balance"
FROM "financial_products" fp
WHERE a."product_id" = fp."id"
  AND fp."type" = 'CONTRIBUTION'
  AND a."status" <> 'CLOSED';

-- Backfill existing AH-BASICA (Ahorro Capital de Trabajo) accounts:
-- opening deposit (capped at min_balance = $10.00) stays blocked until account closure.
UPDATE "accounts" a
SET "blocked_balance" = GREATEST(0, LEAST(a."balance", fp."min_balance"))
FROM "financial_products" fp
WHERE a."product_id" = fp."id"
  AND fp."code" = 'AH-BASICA'
  AND a."status" <> 'CLOSED';
