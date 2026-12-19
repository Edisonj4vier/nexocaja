import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import {
  AccountStatus,
  ClientStatus,
  IdentificationType,
  PersonType,
  Prisma,
  ProductType,
} from '@prisma/client';
import { ClientsService } from './clients.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { ExportService } from '../../export/export.service';

describe('ClientsService', () => {
  let service: ClientsService;
  let prisma: {
    $queryRaw: jest.Mock;
    client: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
    };
    movement: {
      findMany: jest.Mock;
    };
  };
  let exportService: {
    generateExcel: jest.Mock;
    generatePdf: jest.Mock;
  };

  const mockClient = {
    id: 'client-1',
    memberCode: 'SOC-000001',
    personType: PersonType.NATURAL,
    identificationType: IdentificationType.CEDULA,
    identificationNumber: '1752466951',
    firstName: 'EDISON',
    lastName: 'PÉREZ',
    phone: '0987654321',
    email: 'edison@email.com',
    status: ClientStatus.ACTIVE,
    totalContributions: new Prisma.Decimal('0.00'),
    createdAt: new Date('2026-04-01T15:00:00Z'),
    accounts: [
      {
        id: 'acc-1',
        accountNumber: '210100000001',
        balance: new Prisma.Decimal('150.50'),
        status: AccountStatus.ACTIVE,
        product: {
          name: 'Cuenta Básica',
          code: 'AH-BASICA',
          type: ProductType.SAVINGS,
        },
      },
      {
        id: 'acc-2',
        accountNumber: '210100000002',
        balance: new Prisma.Decimal('50.00'),
        status: AccountStatus.INACTIVE,
        product: {
          name: 'Ahorro Programado',
          code: 'AH-PROG',
          type: ProductType.PROGRAMMED_SAVINGS,
        },
      },
      {
        id: 'acc-3',
        accountNumber: '210100000003',
        balance: new Prisma.Decimal('40.00'),
        status: AccountStatus.ACTIVE,
        product: {
          name: 'Aportaciones Sociales',
          code: 'APORTACIONES',
          type: ProductType.CONTRIBUTION,
        },
      },
    ],
  };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ seq: BigInt(5) }]),
      client: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      movement: {
        findMany: jest.fn(),
      },
    };

    exportService = {
      generateExcel: jest.fn(),
      generatePdf: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClientsService,
        { provide: PrismaService, useValue: prisma },
        { provide: ExportService, useValue: exportService },
      ],
    }).compile();

    service = module.get<ClientsService>(ClientsService);
  });

  describe('create', () => {
    const createDto = {
      personType: PersonType.NATURAL,
      identificationType: IdentificationType.CEDULA,
      identificationNumber: '1752466951',
      firstName: 'MARÍA',
      lastName: 'LÓPEZ',
      phone: '0999112233',
      monthlyIncome: 0,
    };

    it('generates member code via sequence, preserves monthlyIncome=0, sets totalContributions=0, and tracks audit actor', async () => {
      prisma.client.findUnique.mockResolvedValue(null);
      prisma.client.create.mockResolvedValue({
        id: 'client-new',
        memberCode: 'SOC-000005',
        ...createDto,
        status: ClientStatus.ACTIVE,
      });

      const result = await service.create(createDto, 'user-cs-1');

      expect(prisma.client.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            memberCode: 'SOC-000005',
            monthlyIncome: new Prisma.Decimal(0),
            totalContributions: new Prisma.Decimal(0),
            status: ClientStatus.ACTIVE,
            createdById: 'user-cs-1',
            updatedById: 'user-cs-1',
          }),
        }),
      );
      expect(result.memberCode).toBe('SOC-000005');
    });

    it('throws BadRequestException if identification is mathematically invalid', async () => {
      await expect(
        service.create({
          ...createDto,
          identificationNumber: '1752466952',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects LEGAL person with CEDULA instead of corporate RUC', async () => {
      await expect(
        service.create({
          ...createDto,
          personType: PersonType.LEGAL,
          identificationType: IdentificationType.CEDULA,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws ConflictException if identification already exists', async () => {
      prisma.client.findUnique.mockResolvedValue(mockClient);

      await expect(service.create(createDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('update', () => {
    it('revalidates identification when only identificationType changes', async () => {
      prisma.client.findUnique.mockResolvedValue(mockClient);

      await expect(
        service.update('client-1', {
          identificationType: IdentificationType.RUC,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('allows clearing optional fields with explicit null without losing other fields', async () => {
      prisma.client.findUnique.mockResolvedValue(mockClient);
      prisma.client.update.mockResolvedValue({ ...mockClient, email: null });

      await service.update('client-1', { email: null }, 'user-cs-1');

      expect(prisma.client.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'client-1' },
          data: expect.objectContaining({
            email: null,
            updatedById: 'user-cs-1',
          }),
        }),
      );
    });
  });

  describe('updateStatus', () => {
    it('forbids deactivating client with non-zero balances', async () => {
      prisma.client.findUnique.mockResolvedValue(mockClient);

      await expect(
        service.updateStatus(
          'client-1',
          { status: ClientStatus.INACTIVE, reason: 'Retiro voluntario' },
          'admin-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('persists statusReason, statusChangedAt, and statusChangedBy when blocking', async () => {
      prisma.client.findUnique.mockResolvedValue(mockClient);
      prisma.client.update.mockResolvedValue({
        ...mockClient,
        status: ClientStatus.BLOCKED,
      });

      await service.updateStatus(
        'client-1',
        {
          status: ClientStatus.BLOCKED,
          reason: 'Bloqueo preventivo por auditoría',
        },
        'admin-1',
      );

      expect(prisma.client.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: ClientStatus.BLOCKED,
            statusReason: 'Bloqueo preventivo por auditoría',
            statusChangedBy: 'admin-1',
            statusChangedAt: expect.any(Date),
          }),
        }),
      );
    });
  });

  describe('findOne360', () => {
    it('separates totalSavings from CONTRIBUTION totalContributions without double-counting', async () => {
      prisma.client.findUnique.mockResolvedValue(mockClient);
      prisma.movement.findMany.mockResolvedValue([
        {
          id: 'mov-1',
          type: 'DEPOSIT',
          amount: new Prisma.Decimal('100.00'),
          createdAt: new Date(),
        },
      ]);

      const result = await service.findOne360('client-1');

      expect(result.summary.totalSavings).toBe(150.5);
      expect(result.summary.totalContributions).toBe(40);
      expect(result.summary.accountsCount).toBe(3);
      expect(result.summary.activeAccountsCount).toBe(2);
    });

    it('throws NotFoundException if client does not exist', async () => {
      prisma.client.findUnique.mockResolvedValue(null);

      await expect(service.findOne360('non-existing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('export', () => {
    it('maps BLOCKED and SUSPENDED statuses to Spanish in Excel export', async () => {
      prisma.client.findMany.mockResolvedValue([
        { ...mockClient, status: ClientStatus.BLOCKED },
        { ...mockClient, id: 'client-2', status: ClientStatus.SUSPENDED },
      ]);
      exportService.generateExcel.mockResolvedValue(Buffer.from('XLSX'));

      await service.export({}, 'excel');

      expect(exportService.generateExcel).toHaveBeenCalledWith(
        expect.any(Array),
        expect.arrayContaining([
          expect.objectContaining({ status: 'Bloqueado' }),
          expect.objectContaining({ status: 'Suspendido' }),
        ]),
        'Socios Registrados',
      );
    });
  });
});
