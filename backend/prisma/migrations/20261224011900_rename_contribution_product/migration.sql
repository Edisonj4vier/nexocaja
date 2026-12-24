-- Rename APORTACIONES product to Certificado de Aportación
UPDATE "financial_products"
SET "name" = 'Certificado de Aportación'
WHERE "code" = 'APORTACIONES';
