-- Rename default savings product AH-BASICA
UPDATE "financial_products"
SET "name" = 'Ahorro Capital de Trabajo'
WHERE "code" = 'AH-BASICA';

-- Ensure account_number_seq starts at least at 20 for the YYYYMMDD + correlative format
SELECT setval(
  'account_number_seq',
  GREATEST(
    COALESCE(
      (SELECT MAX(CAST(SUBSTRING("account_number" FROM 9) AS BIGINT))
       FROM "accounts"
       WHERE "account_number" ~ '^[0-9]{10,}$'
         AND "account_number" !~ '^2101[0-9]{8}$'),
      19
    ),
    19
  ) + 1,
  false
);
