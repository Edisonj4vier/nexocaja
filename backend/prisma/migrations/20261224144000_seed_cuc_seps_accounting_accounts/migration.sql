-- Seed official CUC / SEPS (Ecuador) chart of accounts into accounting_accounts
-- Idempotent: safe to run on empty (Neon prod) or already-seeded (local dev) databases.
-- Does NOT modify financial_products, loan_products, users, or clients.

DELETE FROM "accounting_accounts"
WHERE "code" IN ('140205', '1402', '410205', '4102', '550105', '5501', '55');

-- Level 1 (Elements)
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

-- Level 2 (Groups)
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
  ('12', 'INVERSIONES', 'ASSET', '1'),
  ('13', 'CARTERA DE CRÉDITOS', 'ASSET', '1'),
  ('14', 'CUENTAS POR COBRAR', 'ASSET', '1'),
  ('15', 'BIENES REALIZABLES', 'ASSET', '1'),
  ('16', 'PROPIEDADES Y EQUIPO', 'ASSET', '1'),
  ('17', 'OTROS ACTIVOS', 'ASSET', '1'),
  ('21', 'OBLIGACIONES CON EL PÚBLICO', 'LIABILITY', '2'),
  ('25', 'CUENTAS POR PAGAR', 'LIABILITY', '2'),
  ('26', 'OBLIGACIONES FINANCIERAS', 'LIABILITY', '2'),
  ('28', 'PROVISIONES', 'LIABILITY', '2'),
  ('29', 'OTROS PASIVOS', 'LIABILITY', '2'),
  ('31', 'CAPITAL SOCIAL', 'EQUITY', '3'),
  ('33', 'RESERVAS', 'EQUITY', '3'),
  ('36', 'RESULTADOS', 'EQUITY', '3'),
  ('41', 'GASTOS OPERACIONALES', 'EXPENSE', '4'),
  ('42', 'GASTOS FINANCIEROS', 'EXPENSE', '4'),
  ('43', 'PÉRDIDAS POR DETERIORO Y PROVISIONES', 'EXPENSE', '4'),
  ('45', 'OTROS GASTOS', 'EXPENSE', '4'),
  ('51', 'INGRESOS FINANCIEROS', 'INCOME', '5'),
  ('52', 'INGRESOS POR SERVICIOS', 'INCOME', '5'),
  ('53', 'OTROS INGRESOS OPERACIONALES', 'INCOME', '5'),
  ('58', 'INGRESOS EXTRAORDINARIOS', 'INCOME', '5')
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

-- Level 3 (Accounts)
INSERT INTO "accounting_accounts" ("id", "code", "name", "type", "level", "parent_id", "is_detail", "allow_manual", "is_active", "created_at", "updated_at")
SELECT
  gen_random_uuid()::text,
  v.code,
  v.name,
  v.type::"AccountingAccountType",
  3,
  p.id,
  false,
  false,
  true,
  NOW(),
  NOW()
FROM (VALUES
  ('1101', 'CAJA', 'ASSET', '11'),
  ('1103', 'BANCOS Y OTRAS INSTITUCIONES FINANCIERAS', 'ASSET', '11'),
  ('1201', 'INVERSIONES FINANCIERAS', 'ASSET', '12'),
  ('1301', 'CARTERA DE CRÉDITOS POR VENCER', 'ASSET', '13'),
  ('1302', 'CARTERA DE CRÉDITOS VENCIDA', 'ASSET', '13'),
  ('1399', 'PROVISIÓN PARA CRÉDITOS INCOBRABLES', 'ASSET', '13'),
  ('1401', 'INTERESES POR COBRAR', 'ASSET', '14'),
  ('1605', 'MUEBLES, ENSERES Y EQUIPOS DE OFICINA', 'ASSET', '16'),
  ('1615', 'EQUIPOS DE COMPUTACIÓN', 'ASSET', '16'),
  ('2101', 'DEPÓSITOS A LA VISTA', 'LIABILITY', '21'),
  ('2103', 'DEPÓSITOS A PLAZO', 'LIABILITY', '21'),
  ('2501', 'INTERESES POR PAGAR', 'LIABILITY', '25'),
  ('2504', 'RETENCIONES Y OBLIGACIONES FISCALES', 'LIABILITY', '25'),
  ('3101', 'CAPITAL PAGADO', 'EQUITY', '31'),
  ('3301', 'RESERVAS LEGALES', 'EQUITY', '33'),
  ('3601', 'RESULTADOS ACUMULADOS', 'EQUITY', '36'),
  ('3603', 'RESULTADO DEL EJERCICIO', 'EQUITY', '36'),
  ('4101', 'GASTOS DE PERSONAL', 'EXPENSE', '41'),
  ('4103', 'SERVICIOS VARIOS', 'EXPENSE', '41'),
  ('4201', 'INTERESES CAUSADOS', 'EXPENSE', '42'),
  ('4301', 'PROVISIONES DE CARTERA', 'EXPENSE', '43'),
  ('5101', 'INTERESES Y DESCUENTOS GANADOS', 'INCOME', '51'),
  ('5201', 'COMISIONES Y TARIFAS', 'INCOME', '52')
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

-- Level 4 (Subaccounts / Detail)
INSERT INTO "accounting_accounts" ("id", "code", "name", "type", "level", "parent_id", "is_detail", "allow_manual", "is_active", "created_at", "updated_at")
SELECT
  gen_random_uuid()::text,
  v.code,
  v.name,
  v.type::"AccountingAccountType",
  4,
  p.id,
  true,
  true,
  true,
  NOW(),
  NOW()
FROM (VALUES
  ('110105', 'Caja General / Ventanilla', 'ASSET', '1101'),
  ('110110', 'Caja Chica', 'ASSET', '1101'),
  ('110310', 'Bancos Locales', 'ASSET', '1103'),
  ('120105', 'Depósitos a Plazo en Otras Instituciones', 'ASSET', '1201'),
  ('130105', 'Cartera de Consumo por Vencer', 'ASSET', '1301'),
  ('130110', 'Microcrédito por Vencer', 'ASSET', '1301'),
  ('130205', 'Cartera de Consumo Vencida', 'ASSET', '1302'),
  ('130210', 'Microcrédito Vencido', 'ASSET', '1302'),
  ('139905', 'Provisión de Cartera', 'ASSET', '1399'),
  ('140105', 'Intereses por Cobrar de Cartera', 'ASSET', '1401'),
  ('160505', 'Muebles y Enseres', 'ASSET', '1605'),
  ('161505', 'Equipos de Computación', 'ASSET', '1615'),
  ('210105', 'Ahorro Capital de Trabajo', 'LIABILITY', '2101'),
  ('210110', 'Ahorro Programado', 'LIABILITY', '2101'),
  ('210115', 'Ahorro Juvenil', 'LIABILITY', '2101'),
  ('210305', 'Depósitos a Plazo Fijo', 'LIABILITY', '2103'),
  ('250105', 'Intereses por Pagar sobre Depósitos', 'LIABILITY', '2501'),
  ('250405', 'Retenciones en la Fuente por Pagar', 'LIABILITY', '2504'),
  ('310105', 'Certificados de Aportación', 'EQUITY', '3101'),
  ('330105', 'Fondo Irrepartible de Reserva Legal', 'EQUITY', '3301'),
  ('360105', 'Excedentes / Déficits Acumulados', 'EQUITY', '3601'),
  ('360305', 'Excedente o Déficit del Ejercicio', 'EQUITY', '3603'),
  ('410105', 'Sueldos, Salarios y Beneficios', 'EXPENSE', '4101'),
  ('410305', 'Servicios Básicos y Suministros', 'EXPENSE', '4103'),
  ('420105', 'Intereses Pagados por Depósitos', 'EXPENSE', '4201'),
  ('430105', 'Gasto Provisión Cartera de Créditos', 'EXPENSE', '4301'),
  ('510105', 'Intereses Ganados sobre Cartera', 'INCOME', '5101'),
  ('510110', 'Intereses por Mora', 'INCOME', '5101'),
  ('520105', 'Servicios y Comisiones Diversas', 'INCOME', '5201')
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
