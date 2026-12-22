import { BadRequestException } from '@nestjs/common';
import { LoanPaymentMethod, LoanStatus, Prisma } from '@prisma/client';
import { AmortizationService } from './amortization.service';
import { LoanPaymentsService } from './loan-payments.service';

describe('LoanPaymentsService', () => {
  let service: LoanPaymentsService;
  let amortizationService: AmortizationService;

  const mockExportService = {
    generateLoanPaymentVoucherPdf: jest.fn(),
  } as any;

  beforeEach(() => {
    amortizationService = new AmortizationService();
  });

  it('should allocate payment in waterfall order: LateFee -> Interest -> Principal and mark PAID_OFF when complete', async () => {
    const updateInstallment = jest.fn().mockResolvedValue({});
    const createPayment = jest
      .fn()
      .mockResolvedValue({ id: 'pay-1', receiptNumber: 'PAG-2026-00001' });
    const updateLoan = jest.fn().mockResolvedValue({});

    const txMock: any = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      loan: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'loan-1',
          loanNumber: 'PR-2026-00001',
          clientId: 'client-1',
          status: LoanStatus.ACTIVE,
          graceDays: 0,
          lateFeeRate: new Prisma.Decimal(0),
          outstandingPrincipal: new Prisma.Decimal(100),
          installments: [
            {
              id: 'inst-1',
              installmentNumber: 1,
              dueDate: new Date('2026-02-01'),
              principalAmount: new Prisma.Decimal(100),
              interestAmount: new Prisma.Decimal(10),
              lateFeeAmount: new Prisma.Decimal(5),
              paidPrincipal: new Prisma.Decimal(0),
              paidInterest: new Prisma.Decimal(0),
              paidLateFee: new Prisma.Decimal(0),
            },
          ],
        }),
        update: updateLoan,
      },
      cashRegister: {
        findFirst: jest.fn().mockResolvedValue({ id: 'reg-1', status: 'OPEN' }),
      },
      loanInstallment: {
        update: updateInstallment,
        count: jest.fn().mockResolvedValue(0),
      },
      loanPayment: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: createPayment,
      },
    };

    const prismaMock: any = {
      $transaction: (fn: any) => fn(txMock),
    };

    service = new LoanPaymentsService(
      prismaMock,
      amortizationService,
      mockExportService,
    );

    await service.recordPayment('loan-1', 'user-1', {
      amount: 115,
      paymentMethod: LoanPaymentMethod.CASH,
    });

    expect(createPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          totalAmount: new Prisma.Decimal(115),
          lateFeePaid: new Prisma.Decimal(5),
          interestPaid: new Prisma.Decimal(10),
          principalPaid: new Prisma.Decimal(100),
        }),
      }),
    );

    expect(updateLoan).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: LoanStatus.PAID_OFF,
          outstandingPrincipal: new Prisma.Decimal(0),
        }),
      }),
    );
  });

  it('should reject cash payment when user has no open cash register', async () => {
    const txMock: any = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      loan: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'loan-1',
          status: LoanStatus.ACTIVE,
          installments: [{ id: 'inst-1' }],
        }),
      },
      cashRegister: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };

    const prismaMock: any = {
      $transaction: (fn: any) => fn(txMock),
    };

    service = new LoanPaymentsService(
      prismaMock,
      amortizationService,
      mockExportService,
    );

    await expect(
      service.recordPayment('loan-1', 'user-1', {
        amount: 50,
        paymentMethod: LoanPaymentMethod.CASH,
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
