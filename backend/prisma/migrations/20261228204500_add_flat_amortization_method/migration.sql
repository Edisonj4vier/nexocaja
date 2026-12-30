-- Add FLAT (Interés Simple / Sobre Capital Inicial) to AmortizationMethod enum.
-- Idempotent and safe for production (does NOT modify existing loans or products).

ALTER TYPE "AmortizationMethod" ADD VALUE IF NOT EXISTS 'FLAT';
