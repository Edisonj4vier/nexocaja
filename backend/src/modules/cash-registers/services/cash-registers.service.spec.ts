import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { CashRegistersService } from './cash-registers.service';
import { PrismaService } from '../../../prisma/prisma.service';

describe('CashRegistersService (Accounting Integrity)', () => {
  let service: CashRegistersService;
  let txMock: {
    cashRegister: { findFirst: jest.Mock; update: jest.Mock };
  };
  let prisma: {
    cashRegister: {
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    txMock = {
      cashRegister: { findFirst: jest.fn(), update: jest.fn() },
    };

    prisma = {
      cashRegister: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn((cb: (tx: typeof txMock) => Promise<unknown>) =>
        cb(txMock),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CashRegistersService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<CashRegistersService>(CashRegistersService);
  });

  it('closes register inside $transaction with exact Decimal arithmetic', async () => {
    txMock.cashRegister.findFirst.mockResolvedValue({
      id: 'reg-1',
      userId: 'user-1',
      status: 'OPEN',
      openingBalance: new Prisma.Decimal('0.10'),
      observations: 'Apertura',
      movements: [
        { type: 'DEPOSIT', amount: new Prisma.Decimal('0.20') },
        { type: 'WITHDRAWAL', amount: new Prisma.Decimal('0.05') },
      ],
    });
    txMock.cashRegister.update.mockResolvedValue({
      id: 'reg-1',
      status: 'CLOSED',
      closingBalance: new Prisma.Decimal('0.25'),
    });

    await service.close('user-1', { observations: 'Cierre exacto' });

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(txMock.cashRegister.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'reg-1' },
        data: expect.objectContaining({
          status: 'CLOSED',
          closingBalance: new Prisma.Decimal('0.25'),
        }),
      }),
    );
  });
});
