import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  AccountingAccountType,
  LoanStatus,
  ProductType,
} from '@prisma/client';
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
    account: { findMany: jest.Mock };
    cashRegister: { findMany: jest.Mock };
    loanPayment: { aggregate: jest.Mock };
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
      account: { findMany: jest.fn() },
      cashRegister: { findMany: jest.fn() },
      loanPayment: { aggregate: jest.fn() },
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

  it('builds a balanced CUC/SEPS balance sheet from active loans and accounts', async () => {
    prisma.loan.findMany.mockResolvedValueOnce([
      {
        id: 'loan-1',
        loanNumber: 'PR-2026-00001',
        status: LoanStatus.ACTIVE,
        principalAmount: 1000,
        outstandingPrincipal: 800,
        disbursementMethod: 'ACCOUNT_CREDIT',
        disbursedAt: new Date(),
        product: { code: 'CONSUMO-01', name: 'Crédito de Consumo' },
        client: { firstName: 'FERNANDO', lastName: 'MORALES' },
      },
    ]);
    prisma.account.findMany.mockResolvedValueOnce([
      { balance: 950, product: { code: 'AH-BASICA', name: 'Ahorro Capital de Trabajo', type: ProductType.SAVINGS } },
      { balance: 50, product: { code: 'APORTACIONES', name: 'Certificado de Aportación', type: ProductType.CONTRIBUTION } },
    ]);
    prisma.cashRegister.findMany.mockResolvedValueOnce([{ openingBalance: 100 }]);
    prisma.loanPayment.aggregate.mockResolvedValueOnce({
      _sum: { interestPaid: 25, lateFeePaid: 0 },
    });

    const sheet = await service.getBalanceSheet();

    expect(sheet.equationBalanced).toBe(true);
    expect(sheet.totals.assets).toBe(1000);
    expect(sheet.totals.liabilities).toBe(950);
    expect(sheet.totals.equity).toBe(50);
    expect(sheet.totals.portfolioOutstanding).toBe(800);
    expect(sheet.totals.estimatedAvailableFunds).toBe(200);
    expect(sheet.totals.interestCollected).toBe(25);
  });
});
