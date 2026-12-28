import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  AccountStatus,
  ClientStatus,
  Prisma,
  ProductStatus,
  ProductType,
} from '@prisma/client';
import { AccountsService } from './accounts.service';
import { formatEcuadorDateYMD } from '../../../common/utils/date.util';
import { PrismaService } from '../../../prisma/prisma.service';
import { ExportService } from '../../export/export.service';

describe('AccountsService', () => {
  let service: AccountsService;
  let prisma: {
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
    account: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
    };
    client: {
      findUnique: jest.Mock;
      update: jest.Mock;
    };
    financialProduct: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
    };
    cashRegister: {
      findFirst: jest.Mock;
    };
    movement: {
      findMany: jest.Mock;
      create: jest.Mock;
    };
  };
  let exportService: {
    generateExcel: jest.Mock;
    generatePdf: jest.Mock;
    generateCooperativeStatementPdf: jest.Mock;
  };

  const mockClient = {
    id: 'client-1',
    firstName: 'Edison',
    lastName: 'Pérez',
    identificationNumber: '1712345678',
    phone: '0991234567',
    address: 'Quito, Pichincha',
    city: 'Quito',
    province: 'Pichincha',
    memberCode: 'SOC-000001',
    status: ClientStatus.ACTIVE,
  };

  const mockProduct = {
    id: 'prod-1',
    code: 'AH-BASICA',
    name: 'Ahorro Básico',
    type: ProductType.SAVINGS,
    interestRate: new Prisma.Decimal('2.50'),
    minOpeningAmount: new Prisma.Decimal('10.00'),
    minBalance: new Prisma.Decimal('5.00'),
    status: ProductStatus.ACTIVE,
  };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ seq: BigInt(20) }]),
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
      account: {
        findUnique: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      client: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      financialProduct: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
      },
      cashRegister: {
        findFirst: jest.fn(),
      },
      movement: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
    };

    exportService = {
      generateExcel: jest.fn(),
      generatePdf: jest.fn(),
      generateCooperativeStatementPdf: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccountsService,
        { provide: PrismaService, useValue: prisma },
        { provide: ExportService, useValue: exportService },
      ],
    }).compile();

    service = module.get<AccountsService>(AccountsService);
  });

  describe('create', () => {
    const createDto = {
      clientId: 'client-1',
      productId: 'prod-1',
      agency: 'Matriz',
      beneficiaries: [
        {
          fullName: 'ANA PÉREZ',
          relationship: 'HIJA',
          percentage: 100,
        },
      ],
    };

    it('opens AH-BASICA ($10) + Certificado de Aportación ($5) atomically with open cash register when client has no contribution account', async () => {
      const datePrefix = formatEcuadorDateYMD().replaceAll('-', '');
      const expectedSavingsNumber = `${datePrefix}20`;
      const expectedContribNumber = `${datePrefix}21`;
      const contributionProduct = {
        id: 'prod-contrib',
        code: 'APORTACIONES',
        name: 'Certificado de Aportación',
        type: ProductType.CONTRIBUTION,
        interestRate: new Prisma.Decimal('0.00'),
        status: ProductStatus.ACTIVE,
      };

      prisma.$queryRaw
        .mockResolvedValueOnce([{ seq: BigInt(20) }])
        .mockResolvedValueOnce([{ seq: BigInt(21) }]);
      prisma.client.findUnique.mockResolvedValue(mockClient);
      prisma.financialProduct.findUnique
        .mockResolvedValueOnce(mockProduct)
        .mockResolvedValueOnce(contributionProduct);
      prisma.account.findFirst.mockResolvedValueOnce(null);
      prisma.cashRegister.findFirst.mockResolvedValueOnce({ id: 'reg-1' });
      prisma.account.create
        .mockResolvedValueOnce({
          id: 'acc-savings',
          accountNumber: expectedSavingsNumber,
          balance: new Prisma.Decimal('10.00'),
          blockedBalance: new Prisma.Decimal('10.00'),
          openingAmount: new Prisma.Decimal('10.00'),
          interestRate: new Prisma.Decimal('2.50'),
          agency: 'Matriz',
          status: AccountStatus.ACTIVE,
        })
        .mockResolvedValueOnce({
          id: 'acc-contrib',
          accountNumber: expectedContribNumber,
          balance: new Prisma.Decimal('5.00'),
          blockedBalance: new Prisma.Decimal('5.00'),
          openingAmount: new Prisma.Decimal('5.00'),
          interestRate: new Prisma.Decimal('0.00'),
          agency: 'Matriz',
          status: AccountStatus.ACTIVE,
        });

      const result = (await service.create(createDto, 'user-admin-1')) as {
        accountNumber: string;
        availableBalance?: string;
        companionAccount?: {
          accountNumber: string;
          availableBalance?: string;
        };
      };

      expect(result.accountNumber).toBe(expectedSavingsNumber);
      expect(result.availableBalance).toBe('0.00');
      expect(result.companionAccount?.accountNumber).toBe(
        expectedContribNumber,
      );
      expect(result.companionAccount?.availableBalance).toBe('0.00');
      expect(prisma.account.create).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          data: expect.objectContaining({
            blockedBalance: new Prisma.Decimal('10.00'),
          }),
        }),
      );
      expect(prisma.account.create).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          data: expect.objectContaining({
            blockedBalance: new Prisma.Decimal('5.00'),
          }),
        }),
      );
      expect(prisma.movement.create).toHaveBeenCalledTimes(2);
      expect(prisma.client.update).toHaveBeenCalledWith({
        where: { id: 'client-1' },
        data: {
          totalContributions: { increment: new Prisma.Decimal('5.00') },
        },
      });
    });

    it('opens second AH-BASICA strictly at $0.00 without duplicating Certificado de Aportación', async () => {
      const expectedAccountNumber = `${formatEcuadorDateYMD().replaceAll('-', '')}20`;
      prisma.client.findUnique.mockResolvedValue(mockClient);
      prisma.financialProduct.findUnique.mockResolvedValue(mockProduct);
      prisma.account.findFirst.mockResolvedValueOnce({ id: 'existing-contrib' });
      prisma.account.create.mockResolvedValue({
        id: 'acc-uuid',
        accountNumber: expectedAccountNumber,
        balance: new Prisma.Decimal(0),
        openingAmount: new Prisma.Decimal(0),
        interestRate: new Prisma.Decimal('2.50'),
        agency: 'Matriz',
        status: AccountStatus.ACTIVE,
      });

      const result = await service.create(createDto, 'user-admin-1');

      expect(prisma.account.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            accountNumber: expectedAccountNumber,
            balance: new Prisma.Decimal(0),
            openingAmount: new Prisma.Decimal(0),
            createdById: 'user-admin-1',
            updatedById: 'user-admin-1',
          }),
        }),
      );
      expect(result.accountNumber).toBe(expectedAccountNumber);
      expect(prisma.movement.create).not.toHaveBeenCalled();
    });

    it('rejects opening first AH-BASICA when user has no open cash register', async () => {
      prisma.client.findUnique.mockResolvedValue(mockClient);
      prisma.financialProduct.findUnique.mockResolvedValue(mockProduct);
      prisma.account.findFirst.mockResolvedValueOnce(null);
      prisma.cashRegister.findFirst.mockResolvedValueOnce(null);

      await expect(service.create(createDto, 'user-admin-1')).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.account.create).not.toHaveBeenCalled();
    });

    it('rejects opening account for a BLOCKED or INACTIVE client', async () => {
      prisma.client.findUnique.mockResolvedValue({
        ...mockClient,
        status: ClientStatus.BLOCKED,
      });

      await expect(service.create(createDto)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.account.create).not.toHaveBeenCalled();
    });

    it('rejects opening account with an INACTIVE financial product', async () => {
      prisma.client.findUnique.mockResolvedValue(mockClient);
      prisma.financialProduct.findUnique.mockResolvedValue({
        ...mockProduct,
        status: ProductStatus.INACTIVE,
      });

      await expect(service.create(createDto)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.account.create).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when financial product does not exist', async () => {
      prisma.client.findUnique.mockResolvedValue(mockClient);
      prisma.financialProduct.findUnique.mockResolvedValue(null);

      await expect(service.create(createDto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('rejects negative beneficiary percentages even if they sum to 100', async () => {
      prisma.client.findUnique.mockResolvedValue(mockClient);
      prisma.financialProduct.findUnique.mockResolvedValue(mockProduct);

      await expect(
        service.create({
          ...createDto,
          beneficiaries: [
            { fullName: 'A', relationship: 'HIJO', percentage: 150 },
            { fullName: 'B', relationship: 'HIJO', percentage: -50 },
          ],
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('updateStatus', () => {
    it('forbids reactivating a CLOSED account', async () => {
      prisma.account.findUnique.mockResolvedValue({
        id: 'acc-1',
        status: AccountStatus.CLOSED,
        balance: new Prisma.Decimal('0.00'),
      });

      await expect(
        service.updateStatus(
          'acc-1',
          { status: AccountStatus.ACTIVE },
          'admin-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('forbids closing an account with non-zero balance', async () => {
      prisma.account.findUnique.mockResolvedValue({
        id: 'acc-1',
        status: AccountStatus.ACTIVE,
        balance: new Prisma.Decimal('10.00'),
      });

      await expect(
        service.updateStatus(
          'acc-1',
          { status: AccountStatus.CLOSED, reason: 'Cierre solicitado' },
          'admin-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('records statusReason, closedAt, and actor on valid close', async () => {
      prisma.account.findUnique.mockResolvedValue({
        id: 'acc-1',
        status: AccountStatus.ACTIVE,
        balance: new Prisma.Decimal('0.00'),
      });
      prisma.account.update.mockResolvedValue({
        id: 'acc-1',
        status: AccountStatus.CLOSED,
      });

      await service.updateStatus(
        'acc-1',
        {
          status: AccountStatus.CLOSED,
          reason: 'Liquidación de cuenta por socio',
        },
        'admin-1',
      );

      expect(prisma.account.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'acc-1' },
          data: expect.objectContaining({
            status: AccountStatus.CLOSED,
            statusReason: 'Liquidación de cuenta por socio',
            statusChangedBy: 'admin-1',
            closedAt: expect.any(Date),
          }),
        }),
      );
    });
  });

  describe('findAll & export filter parity', () => {
    it('applies pagination correctly', async () => {
      prisma.account.count.mockResolvedValue(15);
      prisma.account.findMany.mockResolvedValue([
        { id: 'acc-1', accountNumber: '210100000001', balance: '100' },
      ]);

      const result = await service.findAll({ page: 1, limit: 10 });

      expect(result.meta).toEqual({
        total: 15,
        page: 1,
        limit: 10,
        totalPages: 2,
      });
    });

    it('maps CLOSED and FROZEN statuses to Spanish in export and preserves clientId filter', async () => {
      prisma.account.findMany.mockResolvedValue([
        {
          accountNumber: '210100000001',
          balance: new Prisma.Decimal('0.00'),
          status: AccountStatus.CLOSED,
          openedAt: new Date('2026-04-01T15:00:00Z'),
          client: mockClient,
          product: mockProduct,
        },
      ]);
      exportService.generateExcel.mockResolvedValue(Buffer.from('XLSX'));

      await service.export({ clientId: 'client-1' }, 'excel');

      expect(prisma.account.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ clientId: 'client-1' }),
        }),
      );
      expect(exportService.generateExcel).toHaveBeenCalledWith(
        expect.any(Array),
        expect.arrayContaining([
          expect.objectContaining({ status: 'Cerrada' }),
        ]),
        'Cuentas Financieras',
      );
    });
  });

  describe('getAccountStatement and exportStatementPdf', () => {
    const mockAccountWithClient = {
      id: 'acc-1',
      accountNumber: '210100000001',
      openingAmount: new Prisma.Decimal('0.00'),
      balance: new Prisma.Decimal('280.00'),
      status: AccountStatus.ACTIVE,
      openedAt: new Date('2026-01-01T10:00:00Z'),
      client: { ...mockClient, address: null, city: null, province: null },
      product: mockProduct,
    };

    it('calculates exact Decimal conciliation and does not fabricate Quito, Ecuador address', async () => {
      prisma.account.findUnique.mockResolvedValue(mockAccountWithClient);
      prisma.movement.findMany
        .mockResolvedValueOnce([
          { type: 'DEPOSIT', amount: new Prisma.Decimal('0.10') },
        ])
        .mockResolvedValueOnce([
          {
            id: 'mov-1',
            type: 'DEPOSIT',
            amount: new Prisma.Decimal('0.20'),
            observations: 'Depósito exacto',
            createdAt: new Date('2026-04-05T14:30:00Z'),
            user: { firstName: 'Juan', lastName: 'Cajero' },
          },
        ]);

      const statement = await service.getAccountStatement(
        'acc-1',
        '2026-04-01',
        '2026-04-30',
      );

      expect(statement.conciliation.saldoAnterior).toBe(0.1);
      expect(statement.conciliation.totalCreditos).toBe(0.2);
      expect(statement.conciliation.saldoActual).toBe(0.3);
      expect(statement.movements[0].balance).toBe(0.3);
      expect(statement.client.address).toBe('No registrada');
      expect(statement.period).toEqual({
        startDate: '2026-04-01',
        endDate: '2026-04-30',
      });
    });

    it('rejects statement queries where startDate > endDate', async () => {
      prisma.account.findUnique.mockResolvedValue(mockAccountWithClient);

      await expect(
        service.getAccountStatement('acc-1', '2026-05-01', '2026-04-01'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('passbook (libreta de ahorros)', () => {
    const mockAccountWithClient = {
      id: 'acc-1',
      accountNumber: '2026122220',
      agency: 'Matriz',
      status: AccountStatus.ACTIVE,
      passbookNumber: null,
      passbookIssuedAt: null,
      product: { name: 'Ahorro Capital de Trabajo' },
      client: {
        id: 'client-1',
        firstName: 'Luis',
        lastName: 'Rochina',
        identificationNumber: '0202398087',
        memberCode: 'SOC-000001',
      },
    };

    it('issues a sequential passbook number when not yet issued', async () => {
      prisma.account.findUnique.mockResolvedValue(mockAccountWithClient);
      prisma.$queryRaw.mockResolvedValueOnce([{ seq: BigInt(230) }]);
      prisma.account.update.mockResolvedValue({
        id: 'acc-1',
        accountNumber: '2026122220',
        passbookNumber: '00000230',
        passbookIssuedAt: new Date('2026-12-22T12:00:00Z'),
      });

      const result = await service.issuePassbook('acc-1');
      expect(result.passbookNumber).toBe('00000230');
      expect(result.alreadyIssued).toBe(false);
    });

    it('returns existing passbook number idempotently', async () => {
      prisma.account.findUnique.mockResolvedValue({
        ...mockAccountWithClient,
        passbookNumber: '00000230',
        passbookIssuedAt: new Date('2026-12-22T12:00:00Z'),
      });

      const result = await service.issuePassbook('acc-1');
      expect(result.passbookNumber).toBe('00000230');
      expect(result.alreadyIssued).toBe(true);
      expect(prisma.account.update).not.toHaveBeenCalled();
    });

    it('builds fixed 30-row pages with exact running balance and short transaction codes', async () => {
      prisma.account.findUnique.mockResolvedValue({
        ...mockAccountWithClient,
        passbookNumber: '00000230',
      });
      prisma.movement.findMany.mockResolvedValue([
        {
          id: 'mov-11111111-2222-3333-4444-555555555555',
          type: 'DEPOSIT',
          amount: new Prisma.Decimal('100.00'),
          createdAt: new Date('2026-12-22T15:00:00Z'),
        },
        {
          id: 'mov-aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
          type: 'WITHDRAWAL',
          amount: new Prisma.Decimal('25.50'),
          createdAt: new Date('2026-12-22T16:00:00Z'),
        },
      ]);

      const passbook = await service.getPassbook('acc-1');
      expect(passbook.pageSize).toBe(30);
      expect(passbook.totalPages).toBe(1);
      expect(passbook.totalMovements).toBe(2);
      expect(passbook.pages[0].rows).toHaveLength(30);
      expect(passbook.pages[0].rows[0]).toMatchObject({
        lineNumber: 1,
        value: '+100.00',
        balance: '100.00',
        transCode: 'DEP',
        isCredit: true,
      });
      expect(passbook.pages[0].rows[1]).toMatchObject({
        lineNumber: 2,
        value: '-25.50',
        balance: '74.50',
        transCode: 'RET',
        isCredit: false,
      });
      expect(passbook.pages[0].rows[2].date).toBe('');
    });
  });
});
