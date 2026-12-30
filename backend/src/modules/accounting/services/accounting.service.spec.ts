import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { AccountingAccountType, LoanStatus, ProductType } from '@prisma/client';
import { AccountingService } from './accounting.service';
import type { PrismaService } from '../../../prisma/prisma.service';

describe('AccountingService', () => {
  let service: AccountingService;
  let prisma: {
    accountingAccount: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
    };
    loan: { findMany: jest.Mock };
    account: { findMany: jest.Mock; findUnique: jest.Mock; update: jest.Mock };
    cashRegister: { findMany: jest.Mock };
    loanPayment: { findMany: jest.Mock };
    bankCreditNote: {
      groupBy: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
    };
    movement: { create: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(() => {
    prisma = {
      accountingAccount: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      loan: { findMany: jest.fn() },
      account: { findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
      cashRegister: { findMany: jest.fn() },
      loanPayment: { findMany: jest.fn() },
      bankCreditNote: {
        groupBy: jest.fn().mockResolvedValue([]),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      movement: { create: jest.fn() },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };

    service = new AccountingService(prisma as unknown as PrismaService);
  });

  it('lists accounts ordered by code ascending', async () => {
    prisma.accountingAccount.findMany.mockResolvedValueOnce([
      { id: '1', code: '1', name: 'ACTIVO', type: AccountingAccountType.ASSET },
    ]);

    const result = await service.findAllAccounts({
      type: AccountingAccountType.ASSET,
    });

    expect(result).toHaveLength(1);
    expect(prisma.accountingAccount.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { type: AccountingAccountType.ASSET },
        orderBy: { code: 'asc' },
      }),
    );
  });

  it('rejects creating a duplicate account code', async () => {
    prisma.accountingAccount.findUnique.mockResolvedValueOnce({ id: 'exists' });

    await expect(
      service.createAccount({
        code: '110105',
        name: 'Caja Chica',
        type: AccountingAccountType.ASSET,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects creating a child account whose code does not match parent prefix', async () => {
    prisma.accountingAccount.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'parent-1',
        code: '1101',
        type: AccountingAccountType.ASSET,
        level: 3,
        isDetail: false,
      });

    await expect(
      service.createAccount({
        code: '210105',
        name: 'Cuenta errónea',
        type: AccountingAccountType.ASSET,
        parentId: 'parent-1',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('creates a valid detail account under a group parent', async () => {
    prisma.accountingAccount.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'parent-1',
        code: '1101',
        type: AccountingAccountType.ASSET,
        level: 3,
        isDetail: false,
      });
    prisma.accountingAccount.create.mockResolvedValueOnce({
      id: 'new-1',
      code: '110110',
      name: 'Caja Chica Matriz',
      type: AccountingAccountType.ASSET,
      level: 4,
      parentId: 'parent-1',
      isDetail: true,
      allowManual: true,
      isActive: true,
    });

    const created = await service.createAccount({
      code: '110110',
      name: 'Caja Chica Matriz',
      type: AccountingAccountType.ASSET,
      parentId: 'parent-1',
      isDetail: true,
      allowManual: true,
    });

    expect(created.level).toBe(4);
    expect(prisma.accountingAccount.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          code: '110110',
          level: 4,
          parentId: 'parent-1',
        }),
      }),
    );
  });

  it('throws NotFoundException when updating a missing account', async () => {
    prisma.accountingAccount.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.updateAccount('missing-id', { name: 'Nuevo Nombre' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects deactivating an account with active children', async () => {
    prisma.accountingAccount.findUnique.mockResolvedValueOnce({
      id: 'parent-1',
      isDetail: false,
      _count: { children: 2 },
    });
    prisma.accountingAccount.count.mockResolvedValueOnce(1);

    await expect(
      service.updateAccount('parent-1', { isActive: false }),
    ).rejects.toThrow(BadRequestException);
  });

  it('builds a balanced CUC/SEPS balance sheet splitting Consumo and Microcrédito', async () => {
    prisma.loan.findMany.mockResolvedValueOnce([
      {
        id: 'loan-1',
        loanNumber: 'PR-2026-00001',
        status: LoanStatus.ACTIVE,
        principalAmount: 1000,
        outstandingPrincipal: 800,
        disbursementMethod: 'ACCOUNT_CREDIT',
        disbursedAt: new Date(),
        product: {
          code: 'CONSUMO-01',
          name: 'Crédito de Consumo',
          accountingPortfolio:
            '1402 - Cartera de crédito de consumo por vencer',
          accountingOverdue: '1450 - Cartera de crédito de consumo vencida',
        },
        client: { firstName: 'FERNANDO', lastName: 'MORALES' },
      },
      {
        id: 'loan-2',
        loanNumber: 'PR-2026-00002',
        status: LoanStatus.ACTIVE,
        principalAmount: 500,
        outstandingPrincipal: 400,
        disbursementMethod: 'ACCOUNT_CREDIT',
        disbursedAt: new Date(),
        product: {
          code: 'MICRO-01',
          name: 'Microcrédito Productivo',
          accountingPortfolio: '1404 - Cartera de microcrédito por vencer',
          accountingOverdue: '1452 - Cartera de microcrédito vencida',
        },
        client: { firstName: 'ANA', lastName: 'LOPEZ' },
      },
    ]);
    prisma.account.findMany.mockResolvedValueOnce([
      {
        balance: 1450,
        product: {
          code: 'AH-BASICA',
          name: 'Ahorro Capital de Trabajo',
          type: ProductType.SAVINGS,
        },
      },
      {
        balance: 50,
        product: {
          code: 'APORTACIONES',
          name: 'Certificado de Aportación',
          type: ProductType.CONTRIBUTION,
        },
      },
    ]);
    prisma.cashRegister.findMany.mockResolvedValueOnce([
      { openingBalance: 100 },
    ]);
    prisma.loanPayment.findMany.mockResolvedValueOnce([
      {
        interestPaid: 25,
        lateFeePaid: 0,
        loan: {
          product: {
            accountingPortfolio: '1402 - Cartera de crédito de consumo por vencer',
          },
        },
      },
    ]);
    prisma.accountingAccount.findMany.mockResolvedValueOnce([
      {
        id: 'acc-chibuleo',
        code: '11032005',
        name: 'COOPERATIVA CHIBULEO LTDA - CTA AHORRO CORPORATIVO N° 6000500000-37',
      },
    ]);
    prisma.bankCreditNote.groupBy.mockResolvedValueOnce([
      { bankAccountId: 'acc-chibuleo', _sum: { amount: 50 } },
    ]);

    const sheet = await service.getBalanceSheet();

    expect(sheet.equationBalanced).toBe(true);
    expect(sheet.assets.find((a) => a.code === '1103')?.amount).toBe(50);
    expect(sheet.assets.find((a) => a.code === '110320')?.amount).toBe(50);
    expect(sheet.assets.find((a) => a.code === '11032005')?.amount).toBe(50);
    expect(sheet.totals.assets).toBe(1525);
    expect(sheet.totals.liabilities).toBe(1450);
    expect(sheet.totals.equity).toBe(75);
    expect(sheet.totals.portfolioOutstanding).toBe(1200);
    expect(sheet.totals.estimatedAvailableFunds).toBe(275);
    expect(sheet.totals.interestCollected).toBe(25);
    expect(sheet.totals.interestReceivable).toBe(0);
    expect(sheet.assets.find((a) => a.code === '1402')?.amount).toBe(800);
    expect(sheet.assets.find((a) => a.code === '1404')?.amount).toBe(400);
    expect(sheet.liabilities.find((l) => l.code === '21013501')?.amount).toBe(
      1450,
    );
    expect(sheet.equity.find((e) => e.code === '3103')?.amount).toBe(50);
    expect(sheet.equity.find((e) => e.code === '3603')?.amount).toBe(25);
    expect(sheet.income.find((i) => i.code === '510410')?.amount).toBe(25);
  });

  it('routes overdue loans to 1450/1452 and falls back to 1402 when unmapped', async () => {
    prisma.loan.findMany.mockResolvedValueOnce([
      {
        id: 'loan-ovd-1',
        loanNumber: 'PR-2026-00003',
        status: LoanStatus.OVERDUE,
        principalAmount: 300,
        outstandingPrincipal: 200,
        disbursementMethod: 'CASH',
        disbursedAt: new Date(),
        product: {
          code: 'MICRO-01',
          name: 'Microcrédito',
          accountingPortfolio: '1404 - Cartera de microcrédito por vencer',
          accountingOverdue: '1452 - Cartera de microcrédito vencida',
        },
        client: { firstName: 'LUIS', lastName: 'PEREZ' },
      },
      {
        id: 'loan-ovd-2',
        loanNumber: 'PR-2026-00004',
        status: LoanStatus.OVERDUE,
        principalAmount: 150,
        outstandingPrincipal: 100,
        disbursementMethod: 'CASH',
        disbursedAt: new Date(),
        product: {
          code: 'LEGACY-01',
          name: 'Crédito Legacy',
          accountingPortfolio: null,
          accountingOverdue: null,
        },
        client: { firstName: 'MARIA', lastName: 'RUIZ' },
      },
      {
        id: 'loan-act-unmapped',
        loanNumber: 'PR-2026-00005',
        status: LoanStatus.ACTIVE,
        principalAmount: 250,
        outstandingPrincipal: 250,
        disbursementMethod: 'CASH',
        disbursedAt: new Date(),
        product: {
          code: 'LEGACY-01',
          name: 'Crédito Legacy',
          accountingPortfolio: null,
          accountingOverdue: null,
        },
        client: { firstName: 'JOSE', lastName: 'VERA' },
      },
    ]);
    prisma.account.findMany.mockResolvedValueOnce([]);
    prisma.cashRegister.findMany.mockResolvedValueOnce([]);
    prisma.loanPayment.findMany.mockResolvedValueOnce([]);
    prisma.accountingAccount.findMany.mockResolvedValueOnce([]);

    const sheet = await service.getBalanceSheet();

    expect(sheet.assets.find((a) => a.code === '1452')?.amount).toBe(200);
    expect(sheet.assets.find((a) => a.code === '1450')?.amount).toBe(100);
    expect(sheet.assets.find((a) => a.code === '1402')?.amount).toBe(250);
    expect(sheet.assets.find((a) => a.code === '14')?.amount).toBe(550);
    expect(sheet.totals.assets).toBe(0);
  });

  it('classifies installment principal into CUC maturity bands (05-25) and 270-day cap for 1450', async () => {
    const dayMs = 1000 * 60 * 60 * 24;
    const daysFromNow = (d: number) => new Date(Date.now() + d * dayMs);

    prisma.loan.findMany.mockResolvedValueOnce([
      {
        id: 'loan-bands-1',
        loanNumber: 'PR-2026-00010',
        status: LoanStatus.ACTIVE,
        principalAmount: 1000,
        outstandingPrincipal: 1000,
        disbursementMethod: 'ACCOUNT_CREDIT',
        disbursedAt: daysFromNow(-300),
        product: {
          code: 'CONSUMO-01',
          name: 'Crédito de Consumo',
          accountingPortfolio: '1402 - Cartera de crédito de consumo por vencer',
          accountingOverdue: '1450 - Cartera de crédito de consumo vencida',
        },
        installments: [
          {
            dueDate: daysFromNow(-280),
            principalAmount: 150,
            paidPrincipal: 50,
            interestAmount: 40,
            paidInterest: 10,
          }, // 100 vencida >270d -> 145025, 30 int por cobrar -> 160310
          {
            dueDate: daysFromNow(-200),
            principalAmount: 100,
            paidPrincipal: 0,
            interestAmount: 20,
            paidInterest: 0,
          }, // 100 vencida 181-270d -> 145020, 20 int por cobrar -> 160310
          {
            dueDate: daysFromNow(15),
            principalAmount: 200,
            paidPrincipal: 0,
            interestAmount: 30,
            paidInterest: 0,
          }, // 200 -> 140205 (no vencida: no entra en 160310)
          { dueDate: daysFromNow(60), principalAmount: 200, paidPrincipal: 0 }, // 200 -> 140210
          { dueDate: daysFromNow(120), principalAmount: 200, paidPrincipal: 0 }, // 200 -> 140215
          { dueDate: daysFromNow(250), principalAmount: 100, paidPrincipal: 0 }, // 100 -> 140220
          { dueDate: daysFromNow(400), principalAmount: 100, paidPrincipal: 0 }, // 100 -> 140225
        ],
        client: { firstName: 'ANA', lastName: 'MORA' },
      },
    ]);
    prisma.account.findMany.mockResolvedValueOnce([
      {
        balance: 1200,
        product: { code: 'AH-BASICA', name: 'Ahorro', type: ProductType.SAVINGS },
      },
    ]);
    prisma.cashRegister.findMany.mockResolvedValueOnce([]);
    prisma.loanPayment.findMany.mockResolvedValueOnce([
      {
        interestPaid: 10,
        lateFeePaid: 5,
        loan: {
          product: {
            accountingPortfolio: '1402 - Cartera de crédito de consumo por vencer',
          },
        },
      },
    ]);
    prisma.accountingAccount.findMany.mockResolvedValueOnce([]);

    const sheet = await service.getBalanceSheet();

    expect(sheet.equationBalanced).toBe(true);
    expect(sheet.totals.portfolioOutstanding).toBe(1000);
    expect(sheet.totals.interestReceivable).toBe(50);
    expect(sheet.totals.interestCollected).toBe(15);
    expect(sheet.totals.totalIncome).toBe(65);
    expect(sheet.totals.assets).toBe(1265);
    expect(sheet.totals.estimatedAvailableFunds).toBe(215);
    expect(sheet.assets.find((a) => a.code === '14')?.amount).toBe(1000);
    expect(sheet.assets.find((a) => a.code === '1402')?.amount).toBe(800);
    expect(sheet.assets.find((a) => a.code === '140205')?.amount).toBe(200);
    expect(sheet.assets.find((a) => a.code === '140210')?.amount).toBe(200);
    expect(sheet.assets.find((a) => a.code === '140215')?.amount).toBe(200);
    expect(sheet.assets.find((a) => a.code === '140220')?.amount).toBe(100);
    expect(sheet.assets.find((a) => a.code === '140225')?.amount).toBe(100);
    expect(sheet.assets.find((a) => a.code === '1450')?.amount).toBe(200);
    expect(sheet.assets.find((a) => a.code === '145020')?.amount).toBe(100);
    expect(sheet.assets.find((a) => a.code === '145025')?.amount).toBe(100);
    expect(sheet.assets.find((a) => a.code === '145025')?.name).toBe(
      'DE MÁS DE 270 DÍAS',
    );
    expect(sheet.assets.find((a) => a.code === '1603')?.amount).toBe(50);
    expect(sheet.assets.find((a) => a.code === '160310')?.amount).toBe(50);
    expect(sheet.equity.find((e) => e.code === '3603')?.amount).toBe(65);
    expect(sheet.income.find((i) => i.code === '5104')?.amount).toBe(65);
    expect(sheet.income.find((i) => i.code === '510410')?.amount).toBe(60);
    expect(sheet.income.find((i) => i.code === '510450')?.amount).toBe(5);
  });

  describe('createBankCreditNote', () => {
    it('creates a bank credit note, deposits into member account, and records movement', async () => {
      prisma.accountingAccount.findUnique.mockResolvedValueOnce({
        id: 'bank-1',
        code: '11032005',
        name: 'COOPERATIVA CHIBULEO LTDA',
        isDetail: true,
        isActive: true,
      });
      prisma.account.findUnique.mockResolvedValueOnce({
        id: 'acc-1',
        accountNumber: '2026122948',
        status: 'ACTIVE',
      });
      prisma.bankCreditNote.findUnique.mockResolvedValueOnce(null);
      prisma.account.update.mockResolvedValueOnce({ id: 'acc-1', balance: 60 });
      prisma.movement.create.mockResolvedValueOnce({ id: 'mov-1' });
      prisma.bankCreditNote.create.mockResolvedValueOnce({
        id: 'nc-1',
        documentNumber: '5245225',
        transactionDate: new Date('2026-12-29'),
        amount: 50,
        reason: 'DPN. 5245225',
        createdAt: new Date(),
        bankAccount: { id: 'bank-1', code: '11032005', name: 'COOPERATIVA CHIBULEO LTDA' },
        account: {
          id: 'acc-1',
          accountNumber: '2026122948',
          balance: 60,
          product: { code: 'AH-BASICA', name: 'Ahorro' },
          client: { id: 'cli-1', firstName: 'LUIS', lastName: 'ROCHINA', identificationNumber: '1752466951' },
        },
      });

      const res = await service.createBankCreditNote(
        {
          bankAccountId: 'bank-1',
          accountId: 'acc-1',
          documentNumber: '5245225',
          transactionDate: '2026-12-29',
          amount: 50,
          reason: 'DPN. 5245225',
        },
        'user-1',
      );

      expect(res.amount).toBe(50);
      expect(res.account.balance).toBe(60);
      expect(prisma.account.update).toHaveBeenCalledTimes(1);
      expect(prisma.movement.create).toHaveBeenCalledTimes(1);
    });

    it('rejects duplicate documentNumber', async () => {
      prisma.accountingAccount.findUnique.mockResolvedValueOnce({
        id: 'bank-1',
        code: '11032005',
        name: 'COOPERATIVA CHIBULEO LTDA',
        isDetail: true,
        isActive: true,
      });
      prisma.account.findUnique.mockResolvedValueOnce({
        id: 'acc-1',
        accountNumber: '2026122948',
        status: 'ACTIVE',
      });
      prisma.bankCreditNote.findUnique.mockResolvedValueOnce({ id: 'nc-dup' });

      await expect(
        service.createBankCreditNote(
          {
            bankAccountId: 'bank-1',
            accountId: 'acc-1',
            documentNumber: '5245225',
            transactionDate: '2026-12-29',
            amount: 50,
            reason: 'DPN. 5245225',
          },
          'user-1',
        ),
      ).rejects.toThrow(ConflictException);
    });
  });
});
