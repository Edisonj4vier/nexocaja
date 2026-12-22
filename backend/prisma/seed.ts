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
      accountingAccount: '210101 - Depósitos de Ahorro',
      accountingInterest: '510201 - Gastos por Intereses de Ahorro',
      accountingCash: '110101 - Caja General',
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
      accountingAccount: '210102 - Depósitos de Ahorro Menores',
      accountingInterest: '510201 - Gastos por Intereses de Ahorro',
      accountingCash: '110101 - Caja General',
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
      accountingAccount: '210103 - Depósitos de Ahorro Programado',
      accountingInterest: '510202 - Gastos Intereses Ahorro Programado',
      accountingCash: '110101 - Caja General',
      status: ProductStatus.ACTIVE,
    },
    {
      code: 'APORTACIONES',
      name: 'Cuenta de Aportaciones Sociales',
      type: ProductType.CONTRIBUTION,
      interestRate: 0.0,
      interestPeriodicity: 'ANUAL',
      minOpeningAmount: 20,
      minBalance: 20,
      accountingAccount: '310101 - Capital Social / Aportaciones',
      accountingInterest: null,
      accountingCash: '110101 - Caja General',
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

  console.log('✅ Seed finalizado con Productos Financieros, Productos de Crédito y actualización de Socios');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
