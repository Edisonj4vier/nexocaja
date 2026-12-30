import { PrismaClient, UserStatus, ProductType, ProductStatus, PersonType, AmortizationMethod } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando Seed...');

  // Roles
  const adminRole = await prisma.role.upsert({
    where: { name: 'ADMIN' },
    update: {},
    create: {
      name: 'ADMIN',
      description: 'Administrador del sistema',
    },
  });

  await prisma.role.upsert({
    where: { name: 'CASHIER' },
    update: {},
    create: {
      name: 'CASHIER',
      description: 'Cajero',
    },
  });

  await prisma.role.upsert({
    where: { name: 'CUSTOMER_SERVICE' },
    update: {},
    create: {
      name: 'CUSTOMER_SERVICE',
      description: 'Atención al cliente',
    },
  });

  const passwordHash = await bcrypt.hash('Admin123*', 10);

  await prisma.user.upsert({
    where: {
      email: 'admin@nexocaja.local',
    },
    update: {},
    create: {
      firstName: 'ADMIN',
      lastName: 'SISTEMA',
      email: 'admin@nexocaja.local',
      passwordHash,
      status: UserStatus.ACTIVE,
      roleId: adminRole.id,
    },
  });

  // Financial Products
  const products = [
    {
      code: 'AH-BASICA',
      name: 'Ahorro Capital de Trabajo',
      type: ProductType.SAVINGS,
      interestRate: 2.5,
      interestPeriodicity: 'MENSUAL',
      minOpeningAmount: 10,
      minBalance: 10,
      accountingAccount: '21013501 - Ahorro Capital de Trabajo',
      accountingInterest: '410115 - Intereses causados — Depósitos de ahorro',
      accountingCash: '11010510 - Cajas / Ventanillas',
      status: ProductStatus.ACTIVE,
    },
    {
      code: 'AH-JUVENIL',
      name: 'Cuenta de Ahorros Juvenil',
      type: ProductType.SAVINGS,
      interestRate: 3.5,
      interestPeriodicity: 'MENSUAL',
      minOpeningAmount: 5,
      minBalance: 1,
      accountingAccount: '21013503 - Ahorro Juvenil',
      accountingInterest: '410115 - Intereses causados — Depósitos de ahorro',
      accountingCash: '11010510 - Cajas / Ventanillas',
      status: ProductStatus.ACTIVE,
    },
    {
      code: 'AH-PROG',
      name: 'Ahorro Programado Futuro',
      type: ProductType.PROGRAMMED_SAVINGS,
      interestRate: 5.0,
      interestPeriodicity: 'MENSUAL',
      minOpeningAmount: 25,
      minBalance: 25,
      accountingAccount: '21013502 - Ahorro Programado',
      accountingInterest: '410115 - Intereses causados — Depósitos de ahorro',
      accountingCash: '11010510 - Cajas / Ventanillas',
      status: ProductStatus.ACTIVE,
    },
    {
      code: 'APORTACIONES',
      name: 'Certificado de Aportación',
      type: ProductType.CONTRIBUTION,
      interestRate: 0.0,
      interestPeriodicity: 'ANUAL',
      minOpeningAmount: 20,
      minBalance: 20,
      accountingAccount: '3103 - Aportes de socios',
      accountingInterest: null,
      accountingCash: '11010510 - Cajas / Ventanillas',
      status: ProductStatus.ACTIVE,
    },
  ];

  for (const prod of products) {
    await prisma.financialProduct.upsert({
      where: { code: prod.code },
      update: prod,
      create: prod,
    });
  }

  // Update existing clients without memberCode using next available sequence
  const clientsWithCode = await prisma.client.findMany({
    where: { memberCode: { not: null } },
    select: { memberCode: true },
  });
  let maxSeq = clientsWithCode.reduce((max, row) => {
    const match = row.memberCode?.match(/^SOC-(\d+)$/);
    const num = match ? parseInt(match[1], 10) : 0;
    return Math.max(max, num);
  }, 0);

  const existingClients = await prisma.client.findMany({
    where: { memberCode: null },
    orderBy: { createdAt: 'asc' },
  });

  for (const client of existingClients) {
    maxSeq += 1;
    const code = `SOC-${String(maxSeq).padStart(6, '0')}`;
    await prisma.client.update({
      where: { id: client.id },
      data: {
        memberCode: code,
        personType: PersonType.NATURAL,
        nationality: 'Ecuatoriana',
        agency: 'Matriz',
      },
    });
  }

  // Loan Products
  const loanProducts = [
    {
      code: 'MICRO-01',
      name: 'Microcrédito Productivo',
      description: 'Crédito para capital de trabajo, comercio y emprendimientos comunitarios.',
      minAmount: 300,
      maxAmount: 15000,
      minTermMonths: 3,
      maxTermMonths: 36,
      interestRate: 16.5,
      lateFeeRate: 5.0,
      graceDays: 3,
      defaultAmortizationMethod: AmortizationMethod.FRENCH,
      minContributionRatio: 10.0,
      accountingPortfolio: '1404 - Cartera de microcrédito por vencer',
      accountingOverdue: '1452 - Cartera de microcrédito vencida',
      accountingInterestIncome: '510420 - Intereses — Cartera de microcrédito',
      accountingLateFeeIncome: '510450 - Intereses de mora',
      accountingProvision: '149920 - Provisión cartera de microcréditos',
      status: ProductStatus.ACTIVE,
    },
    {
      code: 'CONSUMO-01',
      name: 'Crédito de Consumo',
      description: 'Crédito personal para gastos familiares, educación o equipamiento del hogar.',
      minAmount: 200,
      maxAmount: 10000,
      minTermMonths: 3,
      maxTermMonths: 24,
      interestRate: 15.0,
      lateFeeRate: 4.5,
      graceDays: 3,
      defaultAmortizationMethod: AmortizationMethod.FRENCH,
      minContributionRatio: 10.0,
      accountingPortfolio: '1402 - Cartera de crédito de consumo por vencer',
      accountingOverdue: '1450 - Cartera de crédito de consumo vencida',
      accountingInterestIncome: '510410 - Intereses — Cartera de crédito de consumo',
      accountingLateFeeIncome: '510450 - Intereses de mora',
      accountingProvision: '149910 - Provisión cartera de crédito de consumo',
      status: ProductStatus.ACTIVE,
    },
    {
      code: 'EMERGENTE-01',
      name: 'Crédito Emergente',
      description: 'Línea rápida de corto plazo para imprevistos médicos o urgencias del socio.',
      minAmount: 100,
      maxAmount: 2000,
      minTermMonths: 1,
      maxTermMonths: 12,
      interestRate: 12.0,
      lateFeeRate: 4.0,
      graceDays: 5,
      defaultAmortizationMethod: AmortizationMethod.GERMAN,
      minContributionRatio: 5.0,
      accountingPortfolio: '1402 - Cartera de crédito de consumo por vencer',
      accountingOverdue: '1450 - Cartera de crédito de consumo vencida',
      accountingInterestIncome: '510410 - Intereses — Cartera de crédito de consumo',
      accountingLateFeeIncome: '510450 - Intereses de mora',
      accountingProvision: '149910 - Provisión cartera de crédito de consumo',
      status: ProductStatus.ACTIVE,
    },
  ];

  for (const lp of loanProducts) {
    await prisma.loanProduct.upsert({
      where: { code: lp.code },
      update: lp,
      create: lp,
    });
  }

  // ==========================================
  // PLAN DE CUENTAS OFICIAL (CUC / SEPS 2023)
  // ==========================================
  // Resolución No. SEPS-IGT-IGS-INSESF-INR-INGINT-2023-0345:
  //   1 = ACTIVO, 2 = PASIVO, 3 = PATRIMONIO, 4 = GASTOS, 5 = INGRESOS
  const accountingAccounts: Array<{
    code: string;
    name: string;
    type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';
    level: number;
    parentCode?: string;
    isDetail: boolean;
    allowManual: boolean;
  }> = [
    // 1. ACTIVO
    { code: '1', name: 'ACTIVO', type: 'ASSET', level: 1, isDetail: false, allowManual: false },
    { code: '11', name: 'FONDOS DISPONIBLES', type: 'ASSET', level: 2, parentCode: '1', isDetail: false, allowManual: false },
    { code: '1101', name: 'CAJA', type: 'ASSET', level: 3, parentCode: '11', isDetail: false, allowManual: false },
    { code: '110105', name: 'Efectivo', type: 'ASSET', level: 4, parentCode: '1101', isDetail: false, allowManual: false },
    { code: '11010505', name: 'Bóveda / Caja principal', type: 'ASSET', level: 5, parentCode: '110105', isDetail: true, allowManual: true },
    { code: '11010510', name: 'Cajas / Ventanillas', type: 'ASSET', level: 5, parentCode: '110105', isDetail: true, allowManual: true },
    { code: '110110', name: 'Caja chica', type: 'ASSET', level: 4, parentCode: '1101', isDetail: true, allowManual: true },
    { code: '1103', name: 'BANCOS Y OTRAS INSTITUCIONES FINANCIERAS', type: 'ASSET', level: 3, parentCode: '11', isDetail: false, allowManual: false },
    { code: '110310', name: 'Entidades del sector financiero público y privado', type: 'ASSET', level: 4, parentCode: '1103', isDetail: true, allowManual: true },
    { code: '110320', name: 'Entidades del sector financiero popular y solidario', type: 'ASSET', level: 4, parentCode: '1103', isDetail: false, allowManual: false },
    { code: '11032005', name: 'COOPERATIVA CHIBULEO LTDA - CTA AHORRO CORPORATIVO N° 6000500000-37', type: 'ASSET', level: 5, parentCode: '110320', isDetail: true, allowManual: true },

    { code: '12', name: 'OPERACIONES INTERFINANCIERAS', type: 'ASSET', level: 2, parentCode: '1', isDetail: false, allowManual: false },
    { code: '13', name: 'INVERSIONES', type: 'ASSET', level: 2, parentCode: '1', isDetail: false, allowManual: false },
    { code: '1305', name: 'INVERSIONES MANTENIDAS HASTA SU VENCIMIENTO', type: 'ASSET', level: 3, parentCode: '13', isDetail: true, allowManual: true },

    { code: '14', name: 'CARTERA DE CRÉDITOS', type: 'ASSET', level: 2, parentCode: '1', isDetail: false, allowManual: false },
    { code: '1402', name: 'CARTERA DE CRÉDITO DE CONSUMO POR VENCER', type: 'ASSET', level: 3, parentCode: '14', isDetail: false, allowManual: false },
    { code: '140205', name: 'Consumo por vencer de 1 a 30 días', type: 'ASSET', level: 4, parentCode: '1402', isDetail: true, allowManual: true },
    { code: '140210', name: 'Consumo por vencer de 31 a 90 días', type: 'ASSET', level: 4, parentCode: '1402', isDetail: true, allowManual: true },
    { code: '140215', name: 'Consumo por vencer de 91 a 180 días', type: 'ASSET', level: 4, parentCode: '1402', isDetail: true, allowManual: true },
    { code: '140220', name: 'Consumo por vencer de 181 a 360 días', type: 'ASSET', level: 4, parentCode: '1402', isDetail: true, allowManual: true },
    { code: '140225', name: 'Consumo por vencer de más de 360 días', type: 'ASSET', level: 4, parentCode: '1402', isDetail: true, allowManual: true },
    { code: '1404', name: 'CARTERA DE MICROCRÉDITO POR VENCER', type: 'ASSET', level: 3, parentCode: '14', isDetail: false, allowManual: false },
    { code: '140405', name: 'Microcrédito por vencer de 1 a 30 días', type: 'ASSET', level: 4, parentCode: '1404', isDetail: true, allowManual: true },
    { code: '140410', name: 'Microcrédito por vencer de 31 a 90 días', type: 'ASSET', level: 4, parentCode: '1404', isDetail: true, allowManual: true },
    { code: '140415', name: 'Microcrédito por vencer de 91 a 180 días', type: 'ASSET', level: 4, parentCode: '1404', isDetail: true, allowManual: true },
    { code: '140420', name: 'Microcrédito por vencer de 181 a 360 días', type: 'ASSET', level: 4, parentCode: '1404', isDetail: true, allowManual: true },
    { code: '140425', name: 'Microcrédito por vencer de más de 360 días', type: 'ASSET', level: 4, parentCode: '1404', isDetail: true, allowManual: true },
    { code: '1426', name: 'CARTERA DE CRÉDITO DE CONSUMO QUE NO DEVENGA INTERESES', type: 'ASSET', level: 3, parentCode: '14', isDetail: true, allowManual: true },
    { code: '1428', name: 'CARTERA DE MICROCRÉDITO QUE NO DEVENGA INTERESES', type: 'ASSET', level: 3, parentCode: '14', isDetail: true, allowManual: true },
    { code: '1450', name: 'CARTERA DE CRÉDITO DE CONSUMO VENCIDA', type: 'ASSET', level: 3, parentCode: '14', isDetail: true, allowManual: true },
    { code: '1452', name: 'CARTERA DE MICROCRÉDITO VENCIDA', type: 'ASSET', level: 3, parentCode: '14', isDetail: true, allowManual: true },
    { code: '1499', name: 'PROVISIONES PARA CRÉDITOS INCOBRABLES', type: 'ASSET', level: 3, parentCode: '14', isDetail: false, allowManual: false },
    { code: '149910', name: 'Provisión cartera de crédito de consumo', type: 'ASSET', level: 4, parentCode: '1499', isDetail: true, allowManual: true },
    { code: '149920', name: 'Provisión cartera de microcréditos', type: 'ASSET', level: 4, parentCode: '1499', isDetail: true, allowManual: true },

    { code: '16', name: 'CUENTAS POR COBRAR', type: 'ASSET', level: 2, parentCode: '1', isDetail: false, allowManual: false },
    { code: '1603', name: 'INTERESES POR COBRAR', type: 'ASSET', level: 3, parentCode: '16', isDetail: false, allowManual: false },
    { code: '160310', name: 'Intereses por cobrar — Crédito de consumo', type: 'ASSET', level: 4, parentCode: '1603', isDetail: true, allowManual: true },
    { code: '160320', name: 'Intereses por cobrar — Microcrédito', type: 'ASSET', level: 4, parentCode: '1603', isDetail: true, allowManual: true },

    { code: '18', name: 'PROPIEDADES Y EQUIPO', type: 'ASSET', level: 2, parentCode: '1', isDetail: false, allowManual: false },
    { code: '1805', name: 'MUEBLES, ENSERES Y EQUIPO DE OFICINA', type: 'ASSET', level: 3, parentCode: '18', isDetail: true, allowManual: true },
    { code: '1806', name: 'EQUIPO DE COMPUTACIÓN', type: 'ASSET', level: 3, parentCode: '18', isDetail: true, allowManual: true },

    { code: '19', name: 'OTROS ACTIVOS', type: 'ASSET', level: 2, parentCode: '1', isDetail: false, allowManual: false },
    { code: '1990', name: 'OTROS ACTIVOS VARIOS', type: 'ASSET', level: 3, parentCode: '19', isDetail: false, allowManual: false },
    { code: '199025', name: 'Faltantes de caja', type: 'ASSET', level: 4, parentCode: '1990', isDetail: true, allowManual: true },

    // 2. PASIVO
    { code: '2', name: 'PASIVO', type: 'LIABILITY', level: 1, isDetail: false, allowManual: false },
    { code: '21', name: 'OBLIGACIONES CON EL PÚBLICO', type: 'LIABILITY', level: 2, parentCode: '2', isDetail: false, allowManual: false },
    { code: '2101', name: 'DEPÓSITOS A LA VISTA', type: 'LIABILITY', level: 3, parentCode: '21', isDetail: false, allowManual: false },
    { code: '210135', name: 'Depósitos de ahorro', type: 'LIABILITY', level: 4, parentCode: '2101', isDetail: false, allowManual: false },
    { code: '21013501', name: 'Ahorro Capital de Trabajo', type: 'LIABILITY', level: 5, parentCode: '210135', isDetail: true, allowManual: true },
    { code: '21013502', name: 'Ahorro Programado', type: 'LIABILITY', level: 5, parentCode: '210135', isDetail: true, allowManual: true },
    { code: '21013503', name: 'Ahorro Juvenil', type: 'LIABILITY', level: 5, parentCode: '210135', isDetail: true, allowManual: true },
    { code: '210155', name: 'Depósitos de cuenta básica', type: 'LIABILITY', level: 4, parentCode: '2101', isDetail: true, allowManual: true },
    { code: '2103', name: 'DEPÓSITOS A PLAZO', type: 'LIABILITY', level: 3, parentCode: '21', isDetail: false, allowManual: false },
    { code: '210305', name: 'Depósitos a plazo de 1 a 30 días', type: 'LIABILITY', level: 4, parentCode: '2103', isDetail: true, allowManual: true },
    { code: '210310', name: 'Depósitos a plazo de 31 a 90 días', type: 'LIABILITY', level: 4, parentCode: '2103', isDetail: true, allowManual: true },
    { code: '210315', name: 'Depósitos a plazo de 91 a 180 días', type: 'LIABILITY', level: 4, parentCode: '2103', isDetail: true, allowManual: true },
    { code: '210320', name: 'Depósitos a plazo de 181 a 360 días', type: 'LIABILITY', level: 4, parentCode: '2103', isDetail: true, allowManual: true },
    { code: '210325', name: 'Depósitos a plazo de más de 361 días', type: 'LIABILITY', level: 4, parentCode: '2103', isDetail: true, allowManual: true },
    { code: '2104', name: 'DEPÓSITOS DE GARANTÍA', type: 'LIABILITY', level: 3, parentCode: '21', isDetail: true, allowManual: true },
    { code: '2105', name: 'DEPÓSITOS RESTRINGIDOS', type: 'LIABILITY', level: 3, parentCode: '21', isDetail: true, allowManual: true },
    { code: '22', name: 'OPERACIONES INTERFINANCIERAS', type: 'LIABILITY', level: 2, parentCode: '2', isDetail: false, allowManual: false },
    { code: '25', name: 'CUENTAS POR PAGAR', type: 'LIABILITY', level: 2, parentCode: '2', isDetail: false, allowManual: false },
    { code: '2501', name: 'INTERESES POR PAGAR', type: 'LIABILITY', level: 3, parentCode: '25', isDetail: true, allowManual: true },
    { code: '2504', name: 'RETENCIONES', type: 'LIABILITY', level: 3, parentCode: '25', isDetail: true, allowManual: true },
    { code: '26', name: 'OBLIGACIONES FINANCIERAS', type: 'LIABILITY', level: 2, parentCode: '2', isDetail: false, allowManual: false },
    { code: '29', name: 'OTROS PASIVOS', type: 'LIABILITY', level: 2, parentCode: '2', isDetail: false, allowManual: false },
    { code: '2990', name: 'OTROS PASIVOS VARIOS', type: 'LIABILITY', level: 3, parentCode: '29', isDetail: false, allowManual: false },
    { code: '299005', name: 'Sobrantes de caja', type: 'LIABILITY', level: 4, parentCode: '2990', isDetail: true, allowManual: true },

    // 3. PATRIMONIO
    { code: '3', name: 'PATRIMONIO', type: 'EQUITY', level: 1, isDetail: false, allowManual: false },
    { code: '31', name: 'CAPITAL SOCIAL', type: 'EQUITY', level: 2, parentCode: '3', isDetail: false, allowManual: false },
    { code: '3103', name: 'Aportes de socios', type: 'EQUITY', level: 3, parentCode: '31', isDetail: true, allowManual: true },
    { code: '33', name: 'RESERVAS', type: 'EQUITY', level: 2, parentCode: '3', isDetail: false, allowManual: false },
    { code: '3301', name: 'FONDO IRREPARTIBLE DE RESERVA LEGAL', type: 'EQUITY', level: 3, parentCode: '33', isDetail: false, allowManual: false },
    { code: '330105', name: 'Reserva legal irrepartible', type: 'EQUITY', level: 4, parentCode: '3301', isDetail: true, allowManual: true },
    { code: '36', name: 'RESULTADOS', type: 'EQUITY', level: 2, parentCode: '3', isDetail: false, allowManual: false },
    { code: '3601', name: 'Utilidades o excedentes acumulados', type: 'EQUITY', level: 3, parentCode: '36', isDetail: true, allowManual: true },
    { code: '3602', name: 'Pérdidas acumuladas', type: 'EQUITY', level: 3, parentCode: '36', isDetail: true, allowManual: true },
    { code: '3603', name: 'Utilidad o excedente del ejercicio', type: 'EQUITY', level: 3, parentCode: '36', isDetail: true, allowManual: true },
    { code: '3604', name: 'Pérdida del ejercicio', type: 'EQUITY', level: 3, parentCode: '36', isDetail: true, allowManual: true },

    // 4. GASTOS
    { code: '4', name: 'GASTOS', type: 'EXPENSE', level: 1, isDetail: false, allowManual: false },
    { code: '41', name: 'INTERESES CAUSADOS', type: 'EXPENSE', level: 2, parentCode: '4', isDetail: false, allowManual: false },
    { code: '4101', name: 'OBLIGACIONES CON EL PÚBLICO', type: 'EXPENSE', level: 3, parentCode: '41', isDetail: false, allowManual: false },
    { code: '410115', name: 'Intereses causados — Depósitos de ahorro', type: 'EXPENSE', level: 4, parentCode: '4101', isDetail: true, allowManual: true },
    { code: '410130', name: 'Intereses causados — Depósitos a plazo', type: 'EXPENSE', level: 4, parentCode: '4101', isDetail: true, allowManual: true },
    { code: '410140', name: 'Intereses causados — Cuenta básica', type: 'EXPENSE', level: 4, parentCode: '4101', isDetail: true, allowManual: true },
    { code: '42', name: 'COMISIONES CAUSADAS', type: 'EXPENSE', level: 2, parentCode: '4', isDetail: false, allowManual: false },
    { code: '43', name: 'PÉRDIDAS FINANCIERAS', type: 'EXPENSE', level: 2, parentCode: '4', isDetail: false, allowManual: false },
    { code: '44', name: 'PROVISIONES', type: 'EXPENSE', level: 2, parentCode: '4', isDetail: false, allowManual: false },
    { code: '4402', name: 'CARTERA DE CRÉDITOS', type: 'EXPENSE', level: 3, parentCode: '44', isDetail: false, allowManual: false },
    { code: '440220', name: 'Provisiones — Crédito de consumo', type: 'EXPENSE', level: 4, parentCode: '4402', isDetail: true, allowManual: true },
    { code: '440240', name: 'Provisiones — Microcrédito', type: 'EXPENSE', level: 4, parentCode: '4402', isDetail: true, allowManual: true },
    { code: '45', name: 'GASTOS DE OPERACIÓN', type: 'EXPENSE', level: 2, parentCode: '4', isDetail: false, allowManual: false },
    { code: '4501', name: 'GASTOS DE PERSONAL', type: 'EXPENSE', level: 3, parentCode: '45', isDetail: true, allowManual: true },
    { code: '4503', name: 'SERVICIOS VARIOS', type: 'EXPENSE', level: 3, parentCode: '45', isDetail: false, allowManual: false },
    { code: '450320', name: 'Servicios básicos', type: 'EXPENSE', level: 4, parentCode: '4503', isDetail: true, allowManual: true },
    { code: '4507', name: 'OTROS GASTOS', type: 'EXPENSE', level: 3, parentCode: '45', isDetail: false, allowManual: false },
    { code: '450705', name: 'Suministros diversos', type: 'EXPENSE', level: 4, parentCode: '4507', isDetail: true, allowManual: true },
    { code: '48', name: 'IMPUESTOS Y PARTICIPACIÓN A EMPLEADOS', type: 'EXPENSE', level: 2, parentCode: '4', isDetail: false, allowManual: false },
    { code: '4810', name: 'Participación a empleados', type: 'EXPENSE', level: 3, parentCode: '48', isDetail: true, allowManual: true },
    { code: '4815', name: 'Impuesto a la renta', type: 'EXPENSE', level: 3, parentCode: '48', isDetail: true, allowManual: true },

    // 5. INGRESOS
    { code: '5', name: 'INGRESOS', type: 'INCOME', level: 1, isDetail: false, allowManual: false },
    { code: '51', name: 'INTERESES Y DESCUENTOS GANADOS', type: 'INCOME', level: 2, parentCode: '5', isDetail: false, allowManual: false },
    { code: '5101', name: 'DEPÓSITOS', type: 'INCOME', level: 3, parentCode: '51', isDetail: false, allowManual: false },
    { code: '510110', name: 'Depósitos en entidades financieras', type: 'INCOME', level: 4, parentCode: '5101', isDetail: true, allowManual: true },
    { code: '5104', name: 'INTERESES Y DESCUENTOS DE CARTERA DE CRÉDITOS', type: 'INCOME', level: 3, parentCode: '51', isDetail: false, allowManual: false },
    { code: '510410', name: 'Intereses — Cartera de crédito de consumo', type: 'INCOME', level: 4, parentCode: '5104', isDetail: true, allowManual: true },
    { code: '510420', name: 'Intereses — Cartera de microcrédito', type: 'INCOME', level: 4, parentCode: '5104', isDetail: true, allowManual: true },
    { code: '510450', name: 'Intereses de mora', type: 'INCOME', level: 4, parentCode: '5104', isDetail: true, allowManual: true },
    { code: '52', name: 'COMISIONES GANADAS', type: 'INCOME', level: 2, parentCode: '5', isDetail: false, allowManual: false },
    { code: '53', name: 'UTILIDADES FINANCIERAS', type: 'INCOME', level: 2, parentCode: '5', isDetail: false, allowManual: false },
    { code: '54', name: 'INGRESOS POR SERVICIOS', type: 'INCOME', level: 2, parentCode: '5', isDetail: false, allowManual: false },
    { code: '5490', name: 'OTROS SERVICIOS', type: 'INCOME', level: 3, parentCode: '54', isDetail: false, allowManual: false },
    { code: '549005', name: 'Tarifados con costo máximo', type: 'INCOME', level: 4, parentCode: '5490', isDetail: true, allowManual: true },
    { code: '549010', name: 'Tarifados diferenciados', type: 'INCOME', level: 4, parentCode: '5490', isDetail: true, allowManual: true },
    { code: '55', name: 'OTROS INGRESOS OPERACIONALES', type: 'INCOME', level: 2, parentCode: '5', isDetail: false, allowManual: false },
    { code: '56', name: 'OTROS INGRESOS', type: 'INCOME', level: 2, parentCode: '5', isDetail: false, allowManual: false },
    { code: '5604', name: 'RECUPERACIONES DE ACTIVOS FINANCIEROS', type: 'INCOME', level: 3, parentCode: '56', isDetail: false, allowManual: false },
    { code: '560410', name: 'Reversión de provisiones', type: 'INCOME', level: 4, parentCode: '5604', isDetail: true, allowManual: true },
    { code: '59', name: 'PÉRDIDAS Y GANANCIAS', type: 'INCOME', level: 2, parentCode: '5', isDetail: true, allowManual: true },
  ];

  // Limpiar códigos preliminares que no coinciden con el CUC/SEPS oficial 2023
  await prisma.accountingAccount.deleteMany({
    where: {
      code: {
        in: [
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
          '250105', '250405', '28',
          '310105', '3101',
          '360105', '360305',
          '410105', '410205', '4102', '410305', '4103',
          '420105', '4201',
          '430105', '4301',
          '510105',
          '520105', '5201',
          '550105', '5501', '58',
        ],
      },
    },
  });

  const accountIdByCode = new Map<string, string>();
  for (const acc of accountingAccounts) {
    const parentId = acc.parentCode ? (accountIdByCode.get(acc.parentCode) ?? null) : null;
    const saved = await prisma.accountingAccount.upsert({
      where: { code: acc.code },
      update: {
        name: acc.name,
        type: acc.type,
        level: acc.level,
        parentId,
        isDetail: acc.isDetail,
        allowManual: acc.allowManual,
      },
      create: {
        code: acc.code,
        name: acc.name,
        type: acc.type,
        level: acc.level,
        parentId,
        isDetail: acc.isDetail,
        allowManual: acc.allowManual,
      },
    });
    accountIdByCode.set(acc.code, saved.id);
  }

  console.log('✅ Seed finalizado con Productos Financieros, Productos de Crédito, Plan de Cuentas y actualización de Socios');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
