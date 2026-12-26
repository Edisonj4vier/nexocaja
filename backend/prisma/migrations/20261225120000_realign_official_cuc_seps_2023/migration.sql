-- Realign NexoCaja accounting_accounts, financial_products and loan_products
-- to the official Catálogo Único de Cuentas (CUC) of the SEPS (Ecuador),
-- Resolución No. SEPS-IGT-IGS-INSESF-INR-INGINT-2023-0345 (Oct 2023).
-- Idempotent and safe for both local dev and Neon production (no Render Shell needed).

-- 1. Remove obsolete / misnumbered codes from the previous preliminary seed
DELETE FROM "accounting_accounts"
WHERE "code" IN (
  '120105', '1201',
  '130105', '130110', '1301',
  '130205', '130210', '1302',
  '139905', '1399',
  '140105', '1401',
  '15',
  '160505', '1605',
  '161505', '1615',
  '17',
  '210105', '210110', '210115',
  '250105',
  '250405',
  '28',
  '310105', '3101',
  '360105', '360305',
  '410105', '410305', '4103',
  '420105', '4201',
  '430105', '4301',
  '510105',
  '520105', '5201',
  '58'
);

-- 2. Level 1 — Elements
INSERT INTO "accounting_accounts" ("id", "code", "name", "type", "level", "parent_id", "is_detail", "allow_manual", "is_active", "created_at", "updated_at")
VALUES
  (gen_random_uuid()::text, '1', 'ACTIVO', 'ASSET', 1, NULL, false, false, true, NOW(), NOW()),
  (gen_random_uuid()::text, '2', 'PASIVO', 'LIABILITY', 1, NULL, false, false, true, NOW(), NOW()),
  (gen_random_uuid()::text, '3', 'PATRIMONIO', 'EQUITY', 1, NULL, false, false, true, NOW(), NOW()),
  (gen_random_uuid()::text, '4', 'GASTOS', 'EXPENSE', 1, NULL, false, false, true, NOW(), NOW()),
  (gen_random_uuid()::text, '5', 'INGRESOS', 'INCOME', 1, NULL, false, false, true, NOW(), NOW())
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name",
  "type" = EXCLUDED."type",
  "level" = EXCLUDED."level",
  "parent_id" = NULL,
  "is_detail" = EXCLUDED."is_detail",
  "allow_manual" = EXCLUDED."allow_manual",
  "updated_at" = NOW();

-- 3. Level 2 — Groups
INSERT INTO "accounting_accounts" ("id", "code", "name", "type", "level", "parent_id", "is_detail", "allow_manual", "is_active", "created_at", "updated_at")
SELECT
  gen_random_uuid()::text,
  v.code,
  v.name,
  v.type::"AccountingAccountType",
  2,
  p.id,
  false,
  false,
  true,
  NOW(),
  NOW()
FROM (VALUES
  ('11', 'FONDOS DISPONIBLES', 'ASSET', '1'),
  ('12', 'OPERACIONES INTERFINANCIERAS', 'ASSET', '1'),
  ('13', 'INVERSIONES', 'ASSET', '1'),
  ('14', 'CARTERA DE CRÉDITOS', 'ASSET', '1'),
  ('16', 'CUENTAS POR COBRAR', 'ASSET', '1'),
  ('18', 'PROPIEDADES Y EQUIPO', 'ASSET', '1'),
  ('19', 'OTROS ACTIVOS', 'ASSET', '1'),
  ('21', 'OBLIGACIONES CON EL PÚBLICO', 'LIABILITY', '2'),
  ('22', 'OPERACIONES INTERFINANCIERAS', 'LIABILITY', '2'),
  ('25', 'CUENTAS POR PAGAR', 'LIABILITY', '2'),
  ('26', 'OBLIGACIONES FINANCIERAS', 'LIABILITY', '2'),
  ('29', 'OTROS PASIVOS', 'LIABILITY', '2'),
  ('31', 'CAPITAL SOCIAL', 'EQUITY', '3'),
  ('33', 'RESERVAS', 'EQUITY', '3'),
  ('36', 'RESULTADOS', 'EQUITY', '3'),
  ('41', 'INTERESES CAUSADOS', 'EXPENSE', '4'),
  ('42', 'COMISIONES CAUSADAS', 'EXPENSE', '4'),
  ('43', 'PÉRDIDAS FINANCIERAS', 'EXPENSE', '4'),
  ('44', 'PROVISIONES', 'EXPENSE', '4'),
  ('45', 'GASTOS DE OPERACIÓN', 'EXPENSE', '4'),
  ('48', 'IMPUESTOS Y PARTICIPACIÓN A EMPLEADOS', 'EXPENSE', '4'),
  ('51', 'INTERESES Y DESCUENTOS GANADOS', 'INCOME', '5'),
  ('52', 'COMISIONES GANADAS', 'INCOME', '5'),
  ('53', 'UTILIDADES FINANCIERAS', 'INCOME', '5'),
  ('54', 'INGRESOS POR SERVICIOS', 'INCOME', '5'),
  ('55', 'OTROS INGRESOS OPERACIONALES', 'INCOME', '5'),
  ('56', 'OTROS INGRESOS', 'INCOME', '5'),
  ('59', 'PÉRDIDAS Y GANANCIAS', 'INCOME', '5')
) AS v(code, name, type, parent_code)
JOIN "accounting_accounts" p ON p.code = v.parent_code
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name",
  "type" = EXCLUDED."type",
  "level" = EXCLUDED."level",
  "parent_id" = EXCLUDED."parent_id",
  "is_detail" = EXCLUDED."is_detail",
  "allow_manual" = EXCLUDED."allow_manual",
  "updated_at" = NOW();

-- 4. Level 3 — Accounts
INSERT INTO "accounting_accounts" ("id", "code", "name", "type", "level", "parent_id", "is_detail", "allow_manual", "is_active", "created_at", "updated_at")
SELECT
  gen_random_uuid()::text,
  v.code,
  v.name,
  v.type::"AccountingAccountType",
  3,
  p.id,
  v.is_detail,
  v.allow_manual,
  true,
  NOW(),
  NOW()
FROM (VALUES
  ('1101', 'CAJA', 'ASSET', '11', false, false),
  ('1103', 'BANCOS Y OTRAS INSTITUCIONES FINANCIERAS', 'ASSET', '11', false, false),
  ('1305', 'INVERSIONES MANTENIDAS HASTA SU VENCIMIENTO', 'ASSET', '13', true, true),
  ('1402', 'CARTERA DE CRÉDITO DE CONSUMO POR VENCER', 'ASSET', '14', false, false),
  ('1404', 'CARTERA DE MICROCRÉDITO POR VENCER', 'ASSET', '14', false, false),
  ('1426', 'CARTERA DE CRÉDITO DE CONSUMO QUE NO DEVENGA INTERESES', 'ASSET', '14', true, true),
  ('1428', 'CARTERA DE MICROCRÉDITO QUE NO DEVENGA INTERESES', 'ASSET', '14', true, true),
  ('1450', 'CARTERA DE CRÉDITO DE CONSUMO VENCIDA', 'ASSET', '14', true, true),
  ('1452', 'CARTERA DE MICROCRÉDITO VENCIDA', 'ASSET', '14', true, true),
  ('1499', 'PROVISIONES PARA CRÉDITOS INCOBRABLES', 'ASSET', '14', false, false),
  ('1603', 'INTERESES POR COBRAR', 'ASSET', '16', false, false),
  ('1805', 'MUEBLES, ENSERES Y EQUIPO DE OFICINA', 'ASSET', '18', true, true),
  ('1806', 'EQUIPO DE COMPUTACIÓN', 'ASSET', '18', true, true),
  ('1990', 'OTROS ACTIVOS VARIOS', 'ASSET', '19', false, false),
  ('2101', 'DEPÓSITOS A LA VISTA', 'LIABILITY', '21', false, false),
  ('2103', 'DEPÓSITOS A PLAZO', 'LIABILITY', '21', false, false),
  ('2104', 'DEPÓSITOS DE GARANTÍA', 'LIABILITY', '21', true, true),
  ('2105', 'DEPÓSITOS RESTRINGIDOS', 'LIABILITY', '21', true, true),
  ('2501', 'INTERESES POR PAGAR', 'LIABILITY', '25', true, true),
  ('2504', 'RETENCIONES', 'LIABILITY', '25', true, true),
  ('2990', 'OTROS PASIVOS VARIOS', 'LIABILITY', '29', false, false),
  ('3103', 'Aportes de socios', 'EQUITY', '31', true, true),
  ('3301', 'FONDO IRREPARTIBLE DE RESERVA LEGAL', 'EQUITY', '33', false, false),
  ('3601', 'Utilidades o excedentes acumulados', 'EQUITY', '36', true, true),
  ('3602', 'Pérdidas acumuladas', 'EQUITY', '36', true, true),
  ('3603', 'Utilidad o excedente del ejercicio', 'EQUITY', '36', true, true),
  ('3604', 'Pérdida del ejercicio', 'EQUITY', '36', true, true),
  ('4101', 'OBLIGACIONES CON EL PÚBLICO', 'EXPENSE', '41', false, false),
  ('4402', 'CARTERA DE CRÉDITOS', 'EXPENSE', '44', false, false),
  ('4501', 'GASTOS DE PERSONAL', 'EXPENSE', '45', true, true),
  ('4503', 'SERVICIOS VARIOS', 'EXPENSE', '45', false, false),
  ('4507', 'OTROS GASTOS', 'EXPENSE', '45', false, false),
  ('4810', 'Participación a empleados', 'EXPENSE', '48', true, true),
  ('4815', 'Impuesto a la renta', 'EXPENSE', '48', true, true),
  ('5101', 'DEPÓSITOS', 'INCOME', '51', false, false),
  ('5104', 'INTERESES Y DESCUENTOS DE CARTERA DE CRÉDITOS', 'INCOME', '51', false, false),
  ('5490', 'OTROS SERVICIOS', 'INCOME', '54', false, false),
  ('5604', 'RECUPERACIONES DE ACTIVOS FINANCIEROS', 'INCOME', '56', false, false)
) AS v(code, name, type, parent_code, is_detail, allow_manual)
JOIN "accounting_accounts" p ON p.code = v.parent_code
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name",
  "type" = EXCLUDED."type",
  "level" = EXCLUDED."level",
  "parent_id" = EXCLUDED."parent_id",
  "is_detail" = EXCLUDED."is_detail",
  "allow_manual" = EXCLUDED."allow_manual",
  "updated_at" = NOW();

-- 5. Level 4 — Subaccounts (6-digit official SEPS)
INSERT INTO "accounting_accounts" ("id", "code", "name", "type", "level", "parent_id", "is_detail", "allow_manual", "is_active", "created_at", "updated_at")
SELECT
  gen_random_uuid()::text,
  v.code,
  v.name,
  v.type::"AccountingAccountType",
  4,
  p.id,
  v.is_detail,
  v.allow_manual,
  true,
  NOW(),
  NOW()
FROM (VALUES
  ('110105', 'Efectivo', 'ASSET', '1101', false, false),
  ('110110', 'Caja chica', 'ASSET', '1101', true, true),
  ('110310', 'Entidades del sector financiero público y privado', 'ASSET', '1103', true, true),
  ('110320', 'Entidades del sector financiero popular y solidario', 'ASSET', '1103', true, true),
  ('140205', 'Consumo por vencer de 1 a 30 días', 'ASSET', '1402', true, true),
  ('140210', 'Consumo por vencer de 31 a 90 días', 'ASSET', '1402', true, true),
  ('140215', 'Consumo por vencer de 91 a 180 días', 'ASSET', '1402', true, true),
  ('140220', 'Consumo por vencer de 181 a 360 días', 'ASSET', '1402', true, true),
  ('140225', 'Consumo por vencer de más de 360 días', 'ASSET', '1402', true, true),
  ('140405', 'Microcrédito por vencer de 1 a 30 días', 'ASSET', '1404', true, true),
  ('140410', 'Microcrédito por vencer de 31 a 90 días', 'ASSET', '1404', true, true),
  ('140415', 'Microcrédito por vencer de 91 a 180 días', 'ASSET', '1404', true, true),
  ('140420', 'Microcrédito por vencer de 181 a 360 días', 'ASSET', '1404', true, true),
  ('140425', 'Microcrédito por vencer de más de 360 días', 'ASSET', '1404', true, true),
  ('149910', 'Provisión cartera de crédito de consumo', 'ASSET', '1499', true, true),
  ('149920', 'Provisión cartera de microcréditos', 'ASSET', '1499', true, true),
  ('160310', 'Intereses por cobrar — Crédito de consumo', 'ASSET', '1603', true, true),
  ('160320', 'Intereses por cobrar — Microcrédito', 'ASSET', '1603', true, true),
  ('199025', 'Faltantes de caja', 'ASSET', '1990', true, true),
  ('210135', 'Depósitos de ahorro', 'LIABILITY', '2101', false, false),
  ('210155', 'Depósitos de cuenta básica', 'LIABILITY', '2101', true, true),
  ('210305', 'Depósitos a plazo de 1 a 30 días', 'LIABILITY', '2103', true, true),
  ('210310', 'Depósitos a plazo de 31 a 90 días', 'LIABILITY', '2103', true, true),
  ('210315', 'Depósitos a plazo de 91 a 180 días', 'LIABILITY', '2103', true, true),
  ('210320', 'Depósitos a plazo de 181 a 360 días', 'LIABILITY', '2103', true, true),
  ('210325', 'Depósitos a plazo de más de 361 días', 'LIABILITY', '2103', true, true),
  ('299005', 'Sobrantes de caja', 'LIABILITY', '2990', true, true),
  ('330105', 'Reserva legal irrepartible', 'EQUITY', '3301', true, true),
  ('410115', 'Intereses causados — Depósitos de ahorro', 'EXPENSE', '4101', true, true),
  ('410130', 'Intereses causados — Depósitos a plazo', 'EXPENSE', '4101', true, true),
  ('410140', 'Intereses causados — Cuenta básica', 'EXPENSE', '4101', true, true),
  ('440220', 'Provisiones — Crédito de consumo', 'EXPENSE', '4402', true, true),
  ('440240', 'Provisiones — Microcrédito', 'EXPENSE', '4402', true, true),
  ('450320', 'Servicios básicos', 'EXPENSE', '4503', true, true),
  ('450705', 'Suministros diversos', 'EXPENSE', '4507', true, true),
  ('510110', 'Depósitos en entidades financieras', 'INCOME', '5101', true, true),
  ('510410', 'Intereses — Cartera de crédito de consumo', 'INCOME', '5104', true, true),
  ('510420', 'Intereses — Cartera de microcrédito', 'INCOME', '5104', true, true),
  ('510450', 'Intereses de mora', 'INCOME', '5104', true, true),
  ('549005', 'Tarifados con costo máximo', 'INCOME', '5490', true, true),
  ('549010', 'Tarifados diferenciados', 'INCOME', '5490', true, true),
  ('560410', 'Reversión de provisiones', 'INCOME', '5604', true, true)
) AS v(code, name, type, parent_code, is_detail, allow_manual)
JOIN "accounting_accounts" p ON p.code = v.parent_code
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name",
  "type" = EXCLUDED."type",
  "level" = EXCLUDED."level",
  "parent_id" = EXCLUDED."parent_id",
  "is_detail" = EXCLUDED."is_detail",
  "allow_manual" = EXCLUDED."allow_manual",
  "updated_at" = NOW();

-- 6. Level 5 — Internal 8-digit auxiliaries (Section V.7 of SEPS CUC)
INSERT INTO "accounting_accounts" ("id", "code", "name", "type", "level", "parent_id", "is_detail", "allow_manual", "is_active", "created_at", "updated_at")
SELECT
  gen_random_uuid()::text,
  v.code,
  v.name,
  v.type::"AccountingAccountType",
  5,
  p.id,
  true,
  true,
  true,
  NOW(),
  NOW()
FROM (VALUES
  ('11010505', 'Bóveda / Caja principal', 'ASSET', '110105'),
  ('11010510', 'Cajas / Ventanillas', 'ASSET', '110105'),
  ('21013501', 'Ahorro Capital de Trabajo', 'LIABILITY', '210135'),
  ('21013502', 'Ahorro Programado', 'LIABILITY', '210135'),
  ('21013503', 'Ahorro Juvenil', 'LIABILITY', '210135')
) AS v(code, name, type, parent_code)
JOIN "accounting_accounts" p ON p.code = v.parent_code
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name",
  "type" = EXCLUDED."type",
  "level" = EXCLUDED."level",
  "parent_id" = EXCLUDED."parent_id",
  "is_detail" = EXCLUDED."is_detail",
  "allow_manual" = EXCLUDED."allow_manual",
  "updated_at" = NOW();

-- 7. Mark 59 (Pérdidas y Ganancias) as detail leaf for closing entries
UPDATE "accounting_accounts"
SET "is_detail" = true, "allow_manual" = true, "updated_at" = NOW()
WHERE "code" = '59';

-- 8. Realign financial_products to official CUC / SEPS 2023 codes
UPDATE "financial_products"
SET
  "accounting_account" = '21013501 - Ahorro Capital de Trabajo',
  "accounting_interest" = '410115 - Intereses causados — Depósitos de ahorro',
  "accounting_cash" = '11010510 - Cajas / Ventanillas',
  "updated_at" = NOW()
WHERE "code" = 'AH-BASICA';

UPDATE "financial_products"
SET
  "accounting_account" = '21013502 - Ahorro Programado',
  "accounting_interest" = '410115 - Intereses causados — Depósitos de ahorro',
  "accounting_cash" = '11010510 - Cajas / Ventanillas',
  "updated_at" = NOW()
WHERE "code" = 'AH-PROG';

UPDATE "financial_products"
SET
  "accounting_account" = '21013503 - Ahorro Juvenil',
  "accounting_interest" = '410115 - Intereses causados — Depósitos de ahorro',
  "accounting_cash" = '11010510 - Cajas / Ventanillas',
  "updated_at" = NOW()
WHERE "code" = 'AH-JUVENIL';

UPDATE "financial_products"
SET
  "accounting_account" = '3103 - Aportes de socios',
  "accounting_interest" = NULL,
  "accounting_cash" = '11010510 - Cajas / Ventanillas',
  "updated_at" = NOW()
WHERE "code" = 'APORTACIONES';

-- 9. Realign loan_products to official CUC / SEPS 2023 codes
UPDATE "loan_products"
SET
  "accounting_portfolio" = '1404 - Cartera de microcrédito por vencer',
  "accounting_overdue" = '1452 - Cartera de microcrédito vencida',
  "accounting_interest_income" = '510420 - Intereses — Cartera de microcrédito',
  "accounting_late_fee_income" = '510450 - Intereses de mora',
  "accounting_provision" = '149920 - Provisión cartera de microcréditos',
  "updated_at" = NOW()
WHERE "code" = 'MICRO-01';

UPDATE "loan_products"
SET
  "accounting_portfolio" = '1402 - Cartera de crédito de consumo por vencer',
  "accounting_overdue" = '1450 - Cartera de crédito de consumo vencida',
  "accounting_interest_income" = '510410 - Intereses — Cartera de crédito de consumo',
  "accounting_late_fee_income" = '510450 - Intereses de mora',
  "accounting_provision" = '149910 - Provisión cartera de crédito de consumo',
  "updated_at" = NOW()
WHERE "code" IN ('CONSUMO-01', 'EMERGENTE-01');
