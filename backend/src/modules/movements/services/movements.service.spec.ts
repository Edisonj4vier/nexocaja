import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  AccountStatus,
  ClientStatus,
  MovementType,
  Prisma,
  ProductType,
} from '@prisma/client';
import { MovementsService } from './movements.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { ExportService } from '../../export/export.service';

describe('MovementsService (Accounting Integrity)', () => {
  let service: MovementsService;
  let txMock: {
    $executeRaw: jest.Mock;
    account: { findUnique: jest.Mock; update: jest.Mock };
    client: { update: jest.Mock };
    movement: { create: jest.Mock };
  };
  let prisma: {
    cashRegister: { findFirst: jest.Mock };
    account: { findUnique: jest.Mock };
    movement: { findUnique: jest.Mock; findMany: jest.Mock };
    $transaction: jest.Mock;
  };
  let exportService: {
    generateExcel: jest.Mock;
    generatePdf: jest.Mock;
    generateTransactionVoucherPdf: jest.Mock;
  };

  const activeRegister = { id: 'reg-1', userId: 'user-1', status: 'OPEN' };

  const baseAccount = {
    id: 'acc-1',
    accountNumber: '210100000001',
    clientId: 'client-1',
    balance: new Prisma.Decimal('100.00'),
    openingAmount: new Prisma.Decimal('0.00'),
    status: AccountStatus.ACTIVE,
    agency: 'Matriz',
    client: {
      id: 'client-1',
      firstName: 'MARIA',
      lastName: 'LOPEZ',
      identificationNumber: '1752466951',
      status: ClientStatus.ACTIVE,
    },
    product: {
      id: 'prod-1',
      name: 'Cuenta de Ahorros Básica',
      type: ProductType.SAVINGS,
      minOpeningAmount: new Prisma.Decimal('10.00'),
      minBalance: new Prisma.Decimal('5.00'),
    },
    _count: { movements: 1 },
  };

  beforeEach(async () => {
    txMock = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      account: { findUnique: jest.fn(), update: jest.fn() },
      client: { update: jest.fn() },
      movement: { create: jest.fn() },
    };

    prisma = {
      cashRegister: { findFirst: jest.fn().mockResolvedValue(activeRegister) },
      account: { findUnique: jest.fn() },
      movement: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      $transaction: jest.fn((cb: (tx: typeof txMock) => Promise<unknown>) =>
        cb(txMock),
      ),
    };

    exportService = {
      generateExcel: jest.fn(),
      generatePdf: jest.fn(),
      generateTransactionVoucherPdf: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MovementsService,
        { provide: PrismaService, useValue: prisma },
        { provide: ExportService, useValue: exportService },
      ],
    }).compile();

    service = module.get<MovementsService>(MovementsService);
  });

  describe('deposit', () => {
    it('enforces product.minOpeningAmount on the first deposit of a $0 account', async () => {
      txMock.account.findUnique.mockResolvedValue({
        ...baseAccount,
        balance: new Prisma.Decimal('0.00'),
        _count: { movements: 0 },
      });

      await expect(
        service.deposit('user-1', { accountId: 'acc-1', amount: 5 }),
      ).rejects.toThrow(BadRequestException);
      expect(txMock.movement.create).not.toHaveBeenCalled();
    });

    it('rejects deposit if client is BLOCKED or INACTIVE', async () => {
      txMock.account.findUnique.mockResolvedValue({
        ...baseAccount,
        client: { ...baseAccount.client, status: ClientStatus.BLOCKED },
      });

      await expect(
        service.deposit('user-1', { accountId: 'acc-1', amount: 20 }),
      ).rejects.toThrow(BadRequestException);
      expect(txMock.movement.create).not.toHaveBeenCalled();
    });

    it('locks account row inside transaction and syncs client.totalContributions for CONTRIBUTION accounts', async () => {
      txMock.account.findUnique.mockResolvedValue({
        ...baseAccount,
        balance: new Prisma.Decimal('0.00'),
        _count: { movements: 0 },
        product: {
          ...baseAccount.product,
          type: ProductType.CONTRIBUTION,
          minOpeningAmount: new Prisma.Decimal('20.00'),
        },
      });
      txMock.movement.create.mockResolvedValue({ id: 'mov-contrib-1' });
      jest
        .spyOn(service, 'getVoucher')
        .mockResolvedValue({ id: 'mov-contrib-1' } as any);

      await service.deposit('user-1', { accountId: 'acc-1', amount: 25 });

      expect(txMock.$executeRaw).toHaveBeenCalled();
      expect(txMock.account.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'acc-1' },
          data: {
            balance: { increment: new Prisma.Decimal(25) },
            blockedBalance: { increment: new Prisma.Decimal(25) },
          },
        }),
      );
      expect(txMock.client.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'client-1' },
          data: { totalContributions: { increment: new Prisma.Decimal(25) } },
        }),
      );
    });
  });

  describe('withdrawal', () => {
    it('reads and locks account inside $transaction instead of outside', async () => {
      txMock.account.findUnique.mockResolvedValue(baseAccount);
      txMock.movement.create.mockResolvedValue({ id: 'mov-w-1' });
      jest
        .spyOn(service, 'getVoucher')
        .mockResolvedValue({ id: 'mov-w-1' } as any);

      await service.withdrawal('user-1', { accountId: 'acc-1', amount: 50 });

      expect(prisma.account.findUnique).not.toHaveBeenCalled();
      expect(txMock.$executeRaw).toHaveBeenCalled();
      expect(txMock.account.findUnique).toHaveBeenCalled();
    });

    it('rejects withdrawal that violates product.minBalance', async () => {
      txMock.account.findUnique.mockResolvedValue({
        ...baseAccount,
        balance: new Prisma.Decimal('10.00'),
        product: {
          ...baseAccount.product,
          minBalance: new Prisma.Decimal('5.00'),
        },
      });

      await expect(
        service.withdrawal('user-1', { accountId: 'acc-1', amount: 6 }),
      ).rejects.toThrow(BadRequestException);
      expect(txMock.movement.create).not.toHaveBeenCalled();
    });

    it('rejects withdrawal that touches AH-BASICA blocked opening deposit', async () => {
      txMock.account.findUnique.mockResolvedValue({
        ...baseAccount,
        balance: new Prisma.Decimal('25.00'),
        blockedBalance: new Prisma.Decimal('10.00'),
        openingAmount: new Prisma.Decimal('10.00'),
        product: {
          ...baseAccount.product,
          code: 'AH-BASICA',
          minBalance: new Prisma.Decimal('10.00'),
        },
      });

      await expect(
        service.withdrawal('user-1', { accountId: 'acc-1', amount: 16 }),
      ).rejects.toThrow('bloqueado por apertura: $10.00, disponible para retiro: $15.00');
      expect(txMock.movement.create).not.toHaveBeenCalled();
    });

    it('rejects withdrawals on CONTRIBUTION (capital social) accounts', async () => {
      txMock.account.findUnique.mockResolvedValue({
        ...baseAccount,
        product: { ...baseAccount.product, type: ProductType.CONTRIBUTION },
      });

      await expect(
        service.withdrawal('user-1', { accountId: 'acc-1', amount: 10 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects withdrawals on TERM_DEPOSIT accounts', async () => {
      txMock.account.findUnique.mockResolvedValue({
        ...baseAccount,
        product: { ...baseAccount.product, type: ProductType.TERM_DEPOSIT },
      });

      await expect(
        service.withdrawal('user-1', { accountId: 'acc-1', amount: 10 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws NotFoundException when account does not exist inside transaction', async () => {
      txMock.account.findUnique.mockResolvedValue(null);

      await expect(
        service.withdrawal('user-1', { accountId: 'missing', amount: 10 }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getVoucher', () => {
    it('computes exact Decimal balances without float drift and uses America/Guayaquil year', async () => {
      // 2027-01-01T02:00:00Z is 2026-12-31 21:00:00 in America/Guayaquil (UTC-5)
      prisma.movement.findUnique.mockResolvedValue({
        id: '12345678-aaaa-bbbb-cccc-1234567890ab',
        type: MovementType.DEPOSIT,
        amount: new Prisma.Decimal('0.20'),
        observations: 'Prueba centavos',
        createdAt: new Date('2027-01-01T02:00:00.000Z'),
        accountId: 'acc-1',
        cashRegisterId: 'reg-1',
        user: { id: 'user-1', firstName: 'Ana', lastName: 'Cajera' },
        account: {
          ...baseAccount,
          openingAmount: new Prisma.Decimal('0.00'),
        },
      });
      prisma.movement.findMany.mockResolvedValue([
        { type: MovementType.DEPOSIT, amount: new Prisma.Decimal('0.10') },
      ]);

      const voucher = await service.getVoucher(
        '12345678-aaaa-bbbb-cccc-1234567890ab',
      );

      expect(voucher.previousBalance).toBe(0.1);
      expect(voucher.newBalance).toBe(0.3);
      expect(voucher.documentNumber).toBe('VCH-2026-12345678');
    });
  });
});
