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
      minBalance: 5,
      accountingAccount: '210105 - Ahorro Capital de Trabajo',
      accountingInterest: '420105 - Intereses Pagados por Depósitos',
      accountingCash: '110105 - Caja General / Ventanilla',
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
      accountingAccount: '210115 - Ahorro Juvenil',
      accountingInterest: '420105 - Intereses Pagados por Depósitos',
      accountingCash: '110105 - Caja General / Ventanilla',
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
      accountingAccount: '210110 - Ahorro Programado',
      accountingInterest: '420105 - Intereses Pagados por Depósitos',
      accountingCash: '110105 - Caja General / Ventanilla',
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
      accountingAccount: '310105 - Certificados de Aportación',
      accountingInterest: null,
      accountingCash: '110105 - Caja General / Ventanilla',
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
  // PLAN DE CUENTAS OFICIAL (CUC / SEPS)
  // ==========================================
  // En el CUC de la SEPS (Ecuador):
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
    { code: '110105', name: 'Caja General / Ventanilla', type: 'ASSET', level: 4, parentCode: '1101', isDetail: true, allowManual: true },
    { code: '110110', name: 'Caja Chica', type: 'ASSET', level: 4, parentCode: '1101', isDetail: true, allowManual: true },
    { code: '1103', name: 'BANCOS Y OTRAS INSTITUCIONES FINANCIERAS', type: 'ASSET', level: 3, parentCode: '11', isDetail: false, allowManual: false },
    { code: '110310', name: 'Bancos Locales', type: 'ASSET', level: 4, parentCode: '1103', isDetail: true, allowManual: true },

    { code: '12', name: 'INVERSIONES', type: 'ASSET', level: 2, parentCode: '1', isDetail: false, allowManual: false },
    { code: '1201', name: 'INVERSIONES FINANCIERAS', type: 'ASSET', level: 3, parentCode: '12', isDetail: false, allowManual: false },
    { code: '120105', name: 'Depósitos a Plazo en Otras Instituciones', type: 'ASSET', level: 4, parentCode: '1201', isDetail: true, allowManual: true },

    { code: '13', name: 'CARTERA DE CRÉDITOS', type: 'ASSET', level: 2, parentCode: '1', isDetail: false, allowManual: false },
    { code: '1301', name: 'CARTERA DE CRÉDITOS POR VENCER', type: 'ASSET', level: 3, parentCode: '13', isDetail: false, allowManual: false },
    { code: '130105', name: 'Cartera de Consumo por Vencer', type: 'ASSET', level: 4, parentCode: '1301', isDetail: true, allowManual: true },
    { code: '130110', name: 'Microcrédito por Vencer', type: 'ASSET', level: 4, parentCode: '1301', isDetail: true, allowManual: true },
    { code: '1302', name: 'CARTERA DE CRÉDITOS VENCIDA', type: 'ASSET', level: 3, parentCode: '13', isDetail: false, allowManual: false },
    { code: '130205', name: 'Cartera de Consumo Vencida', type: 'ASSET', level: 4, parentCode: '1302', isDetail: true, allowManual: true },
    { code: '130210', name: 'Microcrédito Vencido', type: 'ASSET', level: 4, parentCode: '1302', isDetail: true, allowManual: true },
    { code: '1399', name: 'PROVISIÓN PARA CRÉDITOS INCOBRABLES', type: 'ASSET', level: 3, parentCode: '13', isDetail: false, allowManual: false },
    { code: '139905', name: 'Provisión de Cartera', type: 'ASSET', level: 4, parentCode: '1399', isDetail: true, allowManual: true },

    { code: '14', name: 'CUENTAS POR COBRAR', type: 'ASSET', level: 2, parentCode: '1', isDetail: false, allowManual: false },
    { code: '1401', name: 'INTERESES POR COBRAR', type: 'ASSET', level: 3, parentCode: '14', isDetail: false, allowManual: false },
    { code: '140105', name: 'Intereses por Cobrar de Cartera', type: 'ASSET', level: 4, parentCode: '1401', isDetail: true, allowManual: true },

    { code: '15', name: 'BIENES REALIZABLES', type: 'ASSET', level: 2, parentCode: '1', isDetail: false, allowManual: false },
    { code: '16', name: 'PROPIEDADES Y EQUIPO', type: 'ASSET', level: 2, parentCode: '1', isDetail: false, allowManual: false },
    { code: '1605', name: 'MUEBLES, ENSERES Y EQUIPOS DE OFICINA', type: 'ASSET', level: 3, parentCode: '16', isDetail: false, allowManual: false },
    { code: '160505', name: 'Muebles y Enseres', type: 'ASSET', level: 4, parentCode: '1605', isDetail: true, allowManual: true },
    { code: '1615', name: 'EQUIPOS DE COMPUTACIÓN', type: 'ASSET', level: 3, parentCode: '16', isDetail: false, allowManual: false },
    { code: '161505', name: 'Equipos de Computación', type: 'ASSET', level: 4, parentCode: '1615', isDetail: true, allowManual: true },
    { code: '17', name: 'OTROS ACTIVOS', type: 'ASSET', level: 2, parentCode: '1', isDetail: false, allowManual: false },

    // 2. PASIVO
    { code: '2', name: 'PASIVO', type: 'LIABILITY', level: 1, isDetail: false, allowManual: false },
    { code: '21', name: 'OBLIGACIONES CON EL PÚBLICO', type: 'LIABILITY', level: 2, parentCode: '2', isDetail: false, allowManual: false },
    { code: '2101', name: 'DEPÓSITOS A LA VISTA', type: 'LIABILITY', level: 3, parentCode: '21', isDetail: false, allowManual: false },
    { code: '210105', name: 'Ahorro Capital de Trabajo', type: 'LIABILITY', level: 4, parentCode: '2101', isDetail: true, allowManual: true },
    { code: '210110', name: 'Ahorro Programado', type: 'LIABILITY', level: 4, parentCode: '2101', isDetail: true, allowManual: true },
    { code: '210115', name: 'Ahorro Juvenil', type: 'LIABILITY', level: 4, parentCode: '2101', isDetail: true, allowManual: true },
    { code: '2103', name: 'DEPÓSITOS A PLAZO', type: 'LIABILITY', level: 3, parentCode: '21', isDetail: false, allowManual: false },
    { code: '210305', name: 'Depósitos a Plazo Fijo', type: 'LIABILITY', level: 4, parentCode: '2103', isDetail: true, allowManual: true },
    { code: '25', name: 'CUENTAS POR PAGAR', type: 'LIABILITY', level: 2, parentCode: '2', isDetail: false, allowManual: false },
    { code: '2501', name: 'INTERESES POR PAGAR', type: 'LIABILITY', level: 3, parentCode: '25', isDetail: false, allowManual: false },
    { code: '250105', name: 'Intereses por Pagar sobre Depósitos', type: 'LIABILITY', level: 4, parentCode: '2501', isDetail: true, allowManual: true },
    { code: '2504', name: 'RETENCIONES Y OBLIGACIONES FISCALES', type: 'LIABILITY', level: 3, parentCode: '25', isDetail: false, allowManual: false },
    { code: '250405', name: 'Retenciones en la Fuente por Pagar', type: 'LIABILITY', level: 4, parentCode: '2504', isDetail: true, allowManual: true },
    { code: '26', name: 'OBLIGACIONES FINANCIERAS', type: 'LIABILITY', level: 2, parentCode: '2', isDetail: false, allowManual: false },
    { code: '28', name: 'PROVISIONES', type: 'LIABILITY', level: 2, parentCode: '2', isDetail: false, allowManual: false },
    { code: '29', name: 'OTROS PASIVOS', type: 'LIABILITY', level: 2, parentCode: '2', isDetail: false, allowManual: false },

    // 3. PATRIMONIO
    { code: '3', name: 'PATRIMONIO', type: 'EQUITY', level: 1, isDetail: false, allowManual: false },
    { code: '31', name: 'CAPITAL SOCIAL', type: 'EQUITY', level: 2, parentCode: '3', isDetail: false, allowManual: false },
    { code: '3101', name: 'CAPITAL PAGADO', type: 'EQUITY', level: 3, parentCode: '31', isDetail: false, allowManual: false },
    { code: '310105', name: 'Certificados de Aportación', type: 'EQUITY', level: 4, parentCode: '3101', isDetail: true, allowManual: true },
    { code: '33', name: 'RESERVAS', type: 'EQUITY', level: 2, parentCode: '3', isDetail: false, allowManual: false },
    { code: '3301', name: 'RESERVAS LEGALES', type: 'EQUITY', level: 3, parentCode: '33', isDetail: false, allowManual: false },
    { code: '330105', name: 'Fondo Irrepartible de Reserva Legal', type: 'EQUITY', level: 4, parentCode: '3301', isDetail: true, allowManual: true },
    { code: '36', name: 'RESULTADOS', type: 'EQUITY', level: 2, parentCode: '3', isDetail: false, allowManual: false },
    { code: '3601', name: 'RESULTADOS ACUMULADOS', type: 'EQUITY', level: 3, parentCode: '36', isDetail: false, allowManual: false },
    { code: '360105', name: 'Excedentes / Déficits Acumulados', type: 'EQUITY', level: 4, parentCode: '3601', isDetail: true, allowManual: true },
    { code: '3603', name: 'RESULTADO DEL EJERCICIO', type: 'EQUITY', level: 3, parentCode: '36', isDetail: false, allowManual: false },
    { code: '360305', name: 'Excedente o Déficit del Ejercicio', type: 'EQUITY', level: 4, parentCode: '3603', isDetail: true, allowManual: true },

    // 4. GASTOS (Grupo 4 en CUC / SEPS)
    { code: '4', name: 'GASTOS', type: 'EXPENSE', level: 1, isDetail: false, allowManual: false },
    { code: '41', name: 'GASTOS OPERACIONALES', type: 'EXPENSE', level: 2, parentCode: '4', isDetail: false, allowManual: false },
    { code: '4101', name: 'GASTOS DE PERSONAL', type: 'EXPENSE', level: 3, parentCode: '41', isDetail: false, allowManual: false },
    { code: '410105', name: 'Sueldos, Salarios y Beneficios', type: 'EXPENSE', level: 4, parentCode: '4101', isDetail: true, allowManual: true },
    { code: '4103', name: 'SERVICIOS VARIOS', type: 'EXPENSE', level: 3, parentCode: '41', isDetail: false, allowManual: false },
    { code: '410305', name: 'Servicios Básicos y Suministros', type: 'EXPENSE', level: 4, parentCode: '4103', isDetail: true, allowManual: true },
    { code: '42', name: 'GASTOS FINANCIEROS', type: 'EXPENSE', level: 2, parentCode: '4', isDetail: false, allowManual: false },
    { code: '4201', name: 'INTERESES CAUSADOS', type: 'EXPENSE', level: 3, parentCode: '42', isDetail: false, allowManual: false },
    { code: '420105', name: 'Intereses Pagados por Depósitos', type: 'EXPENSE', level: 4, parentCode: '4201', isDetail: true, allowManual: true },
    { code: '43', name: 'PÉRDIDAS POR DETERIORO Y PROVISIONES', type: 'EXPENSE', level: 2, parentCode: '4', isDetail: false, allowManual: false },
    { code: '4301', name: 'PROVISIONES DE CARTERA', type: 'EXPENSE', level: 3, parentCode: '43', isDetail: false, allowManual: false },
    { code: '430105', name: 'Gasto Provisión Cartera de Créditos', type: 'EXPENSE', level: 4, parentCode: '4301', isDetail: true, allowManual: true },
    { code: '45', name: 'OTROS GASTOS', type: 'EXPENSE', level: 2, parentCode: '4', isDetail: false, allowManual: false },

    // 5. INGRESOS (Grupo 5 en CUC / SEPS)
    { code: '5', name: 'INGRESOS', type: 'INCOME', level: 1, isDetail: false, allowManual: false },
    { code: '51', name: 'INGRESOS FINANCIEROS', type: 'INCOME', level: 2, parentCode: '5', isDetail: false, allowManual: false },
    { code: '5101', name: 'INTERESES Y DESCUENTOS GANADOS', type: 'INCOME', level: 3, parentCode: '51', isDetail: false, allowManual: false },
    { code: '510105', name: 'Intereses Ganados sobre Cartera', type: 'INCOME', level: 4, parentCode: '5101', isDetail: true, allowManual: true },
    { code: '510110', name: 'Intereses por Mora', type: 'INCOME', level: 4, parentCode: '5101', isDetail: true, allowManual: true },
    { code: '52', name: 'INGRESOS POR SERVICIOS', type: 'INCOME', level: 2, parentCode: '5', isDetail: false, allowManual: false },
    { code: '5201', name: 'COMISIONES Y TARIFAS', type: 'INCOME', level: 3, parentCode: '52', isDetail: false, allowManual: false },
    { code: '520105', name: 'Servicios y Comisiones Diversas', type: 'INCOME', level: 4, parentCode: '5201', isDetail: true, allowManual: true },
    { code: '53', name: 'OTROS INGRESOS OPERACIONALES', type: 'INCOME', level: 2, parentCode: '5', isDetail: false, allowManual: false },
    { code: '58', name: 'INGRESOS EXTRAORDINARIOS', type: 'INCOME', level: 2, parentCode: '5', isDetail: false, allowManual: false },
  ];

  // Limpiar códigos preliminares que no coinciden con la numeración oficial CUC/SEPS
  await prisma.accountingAccount.deleteMany({
    where: {
      code: {
        in: ['140205', '1402', '410205', '4102', '550105', '5501', '55'],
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
