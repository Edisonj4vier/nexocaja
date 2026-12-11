import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AccountStatus,
  InstallmentStatus,
  LoanPaymentMethod,
  LoanStatus,
  MovementType,
  Prisma,
  ProductType,
} from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { ExportService } from '../../export/export.service';
import { CreateLoanPaymentDto } from '../dto/create-loan-payment.dto';
import { AmortizationService } from './amortization.service';

@Injectable()
export class LoanPaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly amortizationService: AmortizationService,
    private readonly exportService: ExportService,
  ) {}

  private async generateReceiptNumber(tx: Prisma.TransactionClient): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `PAG-${year}-`;
    const lastPayment = await tx.loanPayment.findFirst({
      where: { receiptNumber: { startsWith: prefix } },
      orderBy: { receiptNumber: 'desc' },
      select: { receiptNumber: true },
    });

    let nextSeq = 1;
    if (lastPayment?.receiptNumber) {
      const parts = lastPayment.receiptNumber.split('-');
      const parsed = parseInt(parts[2] ?? '0', 10);
      if (Number.isFinite(parsed)) nextSeq = parsed + 1;
    }

    return `${prefix}${String(nextSeq).padStart(5, '0')}`;
  }

  async getNextPaymentQuote(loanId: string) {
    const loan = await this.prisma.loan.findUnique({
      where: { id: loanId },
      include: {
        installments: {
          where: {
            status: { in: [InstallmentStatus.PENDING, InstallmentStatus.PARTIAL, InstallmentStatus.OVERDUE] },
          },
          orderBy: { installmentNumber: 'asc' },
        },
      },
    });

    if (!loan) {
      throw new NotFoundException('Préstamo no encontrado.');
    }

    const now = new Date();
    let totalOverdueAmount = new Prisma.Decimal(0);
    let totalLateFee = new Prisma.Decimal(0);
    let totalPayoffAmount = new Prisma.Decimal(0);

    const installmentsQuote = loan.installments.map((inst) => {
      const remPrincipal = new Prisma.Decimal(inst.principalAmount).minus(inst.paidPrincipal);
      const remInterest = new Prisma.Decimal(inst.interestAmount).minus(inst.paidInterest);
      const { daysPastDue, lateFee } = this.amortizationService.calculateLateFee({
        pendingPrincipal: remPrincipal.toNumber(),
        dueDate: inst.dueDate,
        graceDays: loan.graceDays,
        annualLateFeeRate: Number(loan.lateFeeRate),
        asOfDate: new Date(now.getTime()),
      });

      const effectiveLateFee = Prisma.Decimal.max(
        new Prisma.Decimal(inst.lateFeeAmount),
        new Prisma.Decimal(lateFee),
      );
      const remLateFee = Prisma.Decimal.max(
        new Prisma.Decimal(0),
        effectiveLateFee.minus(inst.paidLateFee),
      );

      const instPendingTotal = remLateFee.plus(remInterest).plus(remPrincipal);
      totalPayoffAmount = totalPayoffAmount.plus(instPendingTotal);
      totalLateFee = totalLateFee.plus(remLateFee);
      if (daysPastDue > 0) {
        totalOverdueAmount = totalOverdueAmount.plus(instPendingTotal);
      }

      return {
        installmentId: inst.id,
        installmentNumber: inst.installmentNumber,
        dueDate: inst.dueDate.toISOString().split('T')[0],
        daysPastDue,
        pendingPrincipal: remPrincipal.toNumber(),
        pendingInterest: remInterest.toNumber(),
        pendingLateFee: remLateFee.toNumber(),
        pendingTotal: instPendingTotal.toNumber(),
      };
    });

    const nextInstallment = installmentsQuote[0] ?? null;
    const suggestedAmount =
      totalOverdueAmount.gt(0)
        ? totalOverdueAmount.toNumber()
        : nextInstallment?.pendingTotal ?? 0;

    return {
      loanId: loan.id,
      loanNumber: loan.loanNumber,
      suggestedAmount,
      totalLateFee: totalLateFee.toNumber(),
      totalPayoffAmount: totalPayoffAmount.toNumber(),
      nextInstallment,
      pendingInstallmentsCount: installmentsQuote.length,
    };
  }

  async recordPayment(loanId: string, userId: string, dto: CreateLoanPaymentDto) {
    const paymentAmountDec = new Prisma.Decimal(dto.amount).toDecimalPlaces(2);

    const payment = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM "loans" WHERE id = ${loanId} FOR UPDATE`;

      const loan = await tx.loan.findUnique({
        where: { id: loanId },
        include: {
          installments: {
            where: {
              status: {
                in: [
                  InstallmentStatus.PENDING,
                  InstallmentStatus.PARTIAL,
                  InstallmentStatus.OVERDUE,
                ],
              },
            },
            orderBy: { installmentNumber: 'asc' },
          },
        },
      });

      if (!loan) {
        throw new NotFoundException('Préstamo no encontrado.');
      }
      if (loan.status !== LoanStatus.ACTIVE && loan.status !== LoanStatus.OVERDUE) {
        throw new BadRequestException(
          'Solo se pueden registrar pagos en préstamos vigentes o en mora.',
        );
      }
      if (loan.installments.length === 0) {
        throw new BadRequestException('Este préstamo no tiene cuotas pendientes.');
      }

      // Validate payment source
      let cashRegisterId: string | null = null;
      if (dto.paymentMethod === LoanPaymentMethod.CASH) {
        const openRegister = await tx.cashRegister.findFirst({
          where: { userId, status: 'OPEN' },
        });
        if (!openRegister) {
          throw new BadRequestException(
            'Debes tener una caja abierta para cobrar cuotas en efectivo.',
          );
        }
        cashRegisterId = openRegister.id;
      } else if (dto.paymentMethod === LoanPaymentMethod.ACCOUNT_DEBIT) {
        if (!dto.accountId) {
          throw new BadRequestException(
            'Debes seleccionar la cuenta de ahorros para debitar el pago.',
          );
        }
        await tx.$executeRaw`SELECT id FROM "accounts" WHERE id = ${dto.accountId} FOR UPDATE`;
        const account = await tx.account.findUnique({
          where: { id: dto.accountId },
          include: { product: true },
        });
        if (!account || account.clientId !== loan.clientId) {
          throw new BadRequestException(
            'La cuenta seleccionada no pertenece al socio titular del préstamo.',
          );
        }
        if (account.status !== AccountStatus.ACTIVE) {
          throw new BadRequestException('La cuenta de ahorros no está activa.');
        }
        if (account.product.type === ProductType.CONTRIBUTION) {
          throw new BadRequestException(
            'No se pueden debitar cuotas desde una cuenta de aportaciones.',
          );
        }
        if (new Prisma.Decimal(account.balance).lt(paymentAmountDec)) {
          throw new BadRequestException(
            `Saldo insuficiente en la cuenta seleccionada (Disponible: $${Number(account.balance).toFixed(2)}).`,
          );
        }

        await tx.account.update({
          where: { id: account.id },
          data: { balance: { decrement: paymentAmountDec } },
        });

        await tx.movement.create({
          data: {
            type: MovementType.LOAN_PAYMENT,
            amount: paymentAmountDec,
            accountId: account.id,
            cashRegisterId: null,
            userId,
            observations:
              dto.observations?.trim() ||
              `Débito por pago de cuota préstamo ${loan.loanNumber}`,
          },
        });
      }

      // Waterfall allocation: Horizontal (oldest installment first) -> Vertical (LateFee -> Interest -> Principal)
      const now = new Date();
      let remainingPayment = paymentAmountDec;
      let totalPrincipalPaid = new Prisma.Decimal(0);
      let totalInterestPaid = new Prisma.Decimal(0);
      let totalLateFeePaid = new Prisma.Decimal(0);

      const allocationsToCreate: Array<{
        installmentId: string;
        principalAmount: Prisma.Decimal;
        interestAmount: Prisma.Decimal;
        lateFeeAmount: Prisma.Decimal;
      }> = [];

      let totalDebtAvailable = new Prisma.Decimal(0);

      for (const inst of loan.installments) {
        const remPrincipal = new Prisma.Decimal(inst.principalAmount).minus(
          inst.paidPrincipal,
        );
        const remInterest = new Prisma.Decimal(inst.interestAmount).minus(
          inst.paidInterest,
        );
        const { lateFee } = this.amortizationService.calculateLateFee({
          pendingPrincipal: remPrincipal.toNumber(),
          dueDate: inst.dueDate,
          graceDays: loan.graceDays,
          annualLateFeeRate: Number(loan.lateFeeRate),
          asOfDate: new Date(now.getTime()),
        });
        const effectiveLateFee = Prisma.Decimal.max(
          new Prisma.Decimal(inst.lateFeeAmount),
          new Prisma.Decimal(lateFee),
        );
        const remLateFee = Prisma.Decimal.max(
          new Prisma.Decimal(0),
          effectiveLateFee.minus(inst.paidLateFee),
        );

        totalDebtAvailable = totalDebtAvailable
          .plus(remLateFee)
          .plus(remInterest)
          .plus(remPrincipal);

        if (remainingPayment.lte(0)) continue;

        const allocLateFee = Prisma.Decimal.min(remainingPayment, remLateFee);
        remainingPayment = remainingPayment.minus(allocLateFee);

        const allocInterest = Prisma.Decimal.min(remainingPayment, remInterest);
        remainingPayment = remainingPayment.minus(allocInterest);

        const allocPrincipal = Prisma.Decimal.min(remainingPayment, remPrincipal);
        remainingPayment = remainingPayment.minus(allocPrincipal);

        if (allocLateFee.gt(0) || allocInterest.gt(0) || allocPrincipal.gt(0)) {
          const newPaidLateFee = new Prisma.Decimal(inst.paidLateFee).plus(allocLateFee);
          const newPaidInterest = new Prisma.Decimal(inst.paidInterest).plus(allocInterest);
          const newPaidPrincipal = new Prisma.Decimal(inst.paidPrincipal).plus(allocPrincipal);

          const isFullyPaid =
            newPaidLateFee.gte(effectiveLateFee) &&
            newPaidInterest.gte(inst.interestAmount) &&
            newPaidPrincipal.gte(inst.principalAmount);

          await tx.loanInstallment.update({
            where: { id: inst.id },
            data: {
              lateFeeAmount: effectiveLateFee,
              paidLateFee: newPaidLateFee,
              paidInterest: newPaidInterest,
              paidPrincipal: newPaidPrincipal,
              status: isFullyPaid
                ? InstallmentStatus.PAID
                : InstallmentStatus.PARTIAL,
              paidAt: isFullyPaid ? now : null,
            },
          });

          allocationsToCreate.push({
            installmentId: inst.id,
            lateFeeAmount: allocLateFee,
            interestAmount: allocInterest,
            principalAmount: allocPrincipal,
          });

          totalLateFeePaid = totalLateFeePaid.plus(allocLateFee);
          totalInterestPaid = totalInterestPaid.plus(allocInterest);
          totalPrincipalPaid = totalPrincipalPaid.plus(allocPrincipal);
        }
      }

      if (paymentAmountDec.gt(totalDebtAvailable.plus(new Prisma.Decimal('0.01')))) {
        throw new BadRequestException(
          `El monto ingresado ($${paymentAmountDec.toFixed(2)}) supera el saldo total adeudado ($${totalDebtAvailable.toFixed(2)}).`,
        );
      }

      const receiptNumber = await this.generateReceiptNumber(tx);
      const createdPayment = await tx.loanPayment.create({
        data: {
          receiptNumber,
          loanId: loan.id,
          cashRegisterId,
          userId,
          paymentMethod: dto.paymentMethod,
          totalAmount: paymentAmountDec,
          principalPaid: totalPrincipalPaid,
          interestPaid: totalInterestPaid,
          lateFeePaid: totalLateFeePaid,
          paymentDate: now,
          observations: dto.observations?.trim(),
          allocations: {
            create: allocationsToCreate,
          },
        },
      });

      const remainingUnpaid = await tx.loanInstallment.count({
        where: {
          loanId: loan.id,
          status: { not: InstallmentStatus.PAID },
        },
      });

      const nextOutstanding = Prisma.Decimal.max(
        new Prisma.Decimal(0),
        new Prisma.Decimal(loan.outstandingPrincipal).minus(totalPrincipalPaid),
      );

      let nextStatus: LoanStatus = loan.status;
      if (remainingUnpaid === 0) {
        nextStatus = LoanStatus.PAID_OFF;
      } else {
        const overdueRemaining = await tx.loanInstallment.count({
          where: {
            loanId: loan.id,
            status: { not: InstallmentStatus.PAID },
            dueDate: {
              lt: new Date(now.getTime() - loan.graceDays * 24 * 60 * 60 * 1000),
            },
          },
        });
        nextStatus = overdueRemaining > 0 ? LoanStatus.OVERDUE : LoanStatus.ACTIVE;
      }

      await tx.loan.update({
        where: { id: loan.id },
        data: {
          outstandingPrincipal: nextOutstanding,
          status: nextStatus,
          ...(nextStatus === LoanStatus.PAID_OFF ? { closedAt: now } : {}),
        },
      });

      return createdPayment;
    });

    return payment;
  }

  async getVoucherPdf(loanId: string, paymentId: string): Promise<Buffer> {
    const payment = await this.prisma.loanPayment.findFirst({
      where: { id: paymentId, loanId },
      include: {
        loan: {
          include: {
            client: true,
            product: true,
          },
        },
        user: true,
      },
    });

    if (!payment) {
      throw new NotFoundException('Comprobante de pago no encontrado.');
    }

    return this.exportService.generateLoanPaymentVoucherPdf({
      receiptNumber: payment.receiptNumber,
      loanNumber: payment.loan.loanNumber,
      productName: payment.loan.product.name,
      clientName: `${payment.loan.client.lastName} ${payment.loan.client.firstName}`,
      clientDni: payment.loan.client.identificationNumber,
      paymentMethod: payment.paymentMethod,
      totalAmount: Number(payment.totalAmount),
      principalPaid: Number(payment.principalPaid),
      interestPaid: Number(payment.interestPaid),
      lateFeePaid: Number(payment.lateFeePaid),
      outstandingPrincipal: Number(payment.loan.outstandingPrincipal),
      paymentDate: payment.paymentDate,
      cashierName: `${payment.user.lastName} ${payment.user.firstName}`,
      observations: payment.observations,
    });
  }
}
