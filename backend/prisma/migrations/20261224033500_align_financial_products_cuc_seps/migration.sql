-- Align existing financial_products accounting codes with official CUC / SEPS (Ecuador)
UPDATE "financial_products"
SET
  "accounting_account" = '210105 - Ahorro Capital de Trabajo',
  "accounting_interest" = '420105 - Intereses Pagados por Depósitos',
  "accounting_cash" = '110105 - Caja General / Ventanilla',
  "updated_at" = NOW()
WHERE "code" = 'AH-BASICA';

UPDATE "financial_products"
SET
  "accounting_account" = '210115 - Ahorro Juvenil',
  "accounting_interest" = '420105 - Intereses Pagados por Depósitos',
  "accounting_cash" = '110105 - Caja General / Ventanilla',
  "updated_at" = NOW()
WHERE "code" = 'AH-JUVENIL';

UPDATE "financial_products"
SET
  "accounting_account" = '210110 - Ahorro Programado',
  "accounting_interest" = '420105 - Intereses Pagados por Depósitos',
  "accounting_cash" = '110105 - Caja General / Ventanilla',
  "updated_at" = NOW()
WHERE "code" = 'AH-PROG';

UPDATE "financial_products"
SET
  "accounting_account" = '310105 - Certificados de Aportación',
  "accounting_interest" = NULL,
  "accounting_cash" = '110105 - Caja General / Ventanilla',
  "updated_at" = NOW()
WHERE "code" = 'APORTACIONES';
