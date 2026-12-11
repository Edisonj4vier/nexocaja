import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AccountStatus,
  AmortizationMethod,
  ClientStatus,
  DisbursementMethod,
  InstallmentStatus,
  LoanFrequency,
  LoanStatus,
  MovementType,
  Prisma,
  ProductStatus,
} from '@prisma/client';
import type { Response } from 'express';
import { PrismaService } from '../../../prisma/prisma.service';
import { ExportColumn, ExportService } from '../../export/export.service';
import { CreateLoanDto } from '../dto/create-loan.dto';
import { DisburseLoanDto } from '../dto/disburse-loan.dto';
import { QueryLoanDto } from '../dto/query-loan.dto';
import { RejectLoanDto } from '../dto/reject-loan.dto';
import { SimulateLoanDto } from '../dto/simulate-loan.dto';
import { AmortizationResult, AmortizationService } from './amortization.service';

@Injectable()
export class LoansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly amortizationService: AmortizationService,
    private readonly exportService: ExportService,
  ) {}

  async simulate(dto: SimulateLoanDto) {
    let productName: string | undefined;

    if (dto.productId) {
      const product = await this.prisma.loanProduct.findUnique({
        where: { id: dto.productId },
      });
      if (!product) {
        throw new NotFoundException('Producto de crédito no encontrado.');
      }
      productName = product.name;

      const minAmt = Number(product.minAmount);
      const maxAmt = Number(product.maxAmount);
      if (dto.principalAmount < minAmt || dto.principalAmount > maxAmt) {
        throw new BadRequestException(
          `El monto para ${product.name} debe estar entre $${minAmt.toFixed(2)} y $${maxAmt.toFixed(2)}.`,
        );
      }
    }

    const method = dto.amortizationMethod ?? AmortizationMethod.FRENCH;
    const frequency = dto.frequency ?? LoanFrequency.MONTHLY;
    const firstPaymentDate = dto.firstPaymentDate
      ? new Date(dto.firstPaymentDate)
      : undefined;

    const primary = this.amortizationService.calculateSchedule({
      principalAmount: dto.principalAmount,
      termCount: dto.termCount,
      annualInterestRate: dto.interestRate,
      method,
      frequency,
      firstPaymentDate,
    });

    let comparison: AmortizationResult | undefined;
    if (dto.includeComparison) {
      const otherMethod =
        method === AmortizationMethod.FRENCH
          ? AmortizationMethod.GERMAN
          : AmortizationMethod.FRENCH;

      comparison = this.amortizationService.calculateSchedule({
        principalAmount: dto.principalAmount,
        termCount: dto.termCount,
        annualInterestRate: dto.interestRate,
        method: otherMethod,
        frequency,
        firstPaymentDate,
      });
    }

    return {
      productName,
      ...primary,
      comparison,
    };
  }

  async exportSimulation(
    dto: SimulateLoanDto,
    format: 'pdf' | 'xlsx',
    res: Response,
  ) {
    const result = await this.simulate({ ...dto, includeComparison: false });
    const methodLabel =
      result.summary.method === AmortizationMethod.FRENCH
        ? 'Sistema Francés (Cuota Fija)'
        : 'Sistema Alemán (Capital Fijo)';

    const columns: ExportColumn[] = [
      { header: 'N° Cuota', key: 'installmentNumber', align: 'center', width: 10 },
      { header: 'Fecha Vencimiento', key: 'dueDate', align: 'center', width: 18 },
      { header: 'Capital ($)', key: 'principalAmount', align: 'right', width: 15 },
      { header: 'Interés ($)', key: 'interestAmount', align: 'right', width: 15 },
      { header: 'Cuota Total ($)', key: 'totalAmount', align: 'right', width: 16 },
      { header: 'Saldo Capital ($)', key: 'remainingBalance', align: 'right', width: 18 },
    ];

    const rows = result.schedule.map((item) => ({
      installmentNumber: item.installmentNumber,
      dueDate: item.dueDate,
      principalAmount: item.principalAmount.toFixed(2),
      interestAmount: item.interestAmount.toFixed(2),
      totalAmount: item.totalAmount.toFixed(2),
      remainingBalance: item.remainingBalance.toFixed(2),
    }));

    const title = `Simulación de Crédito - ${methodLabel} ($${result.summary.principalAmount.toFixed(2)} a ${result.summary.termCount} cuotas, ${result.summary.annualInterestRate}%)`;

    if (format === 'xlsx') {
      const buffer = await this.exportService.generateExcel(
        columns,
        rows,
        'Tabla de Amortización',
      );
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="simulacion-amortizacion.xlsx"',
      );
      return res.send(buffer);
    }

    const buffer = await this.exportService.generatePdf(title, columns, rows);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="simulacion-amortizacion.pdf"',
    );
    return res.send(buffer);
  }

  private async generateLoanNumber(tx: Prisma.TransactionClient): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `PR-${year}-`;
    const lastLoan = await tx.loan.findFirst({
      where: { loanNumber: { startsWith: prefix } },
      orderBy: { loanNumber: 'desc' },
      select: { loanNumber: true },
    });

    let nextSeq = 1;
    if (lastLoan?.loanNumber) {
      const parts = lastLoan.loanNumber.split('-');
      const parsed = parseInt(parts[2] ?? '0', 10);
      if (Number.isFinite(parsed)) nextSeq = parsed + 1;
    }

    return `${prefix}${String(nextSeq).padStart(5, '0')}`;
  }

  async create(userId: string, dto: CreateLoanDto) {
    const [client, product] = await Promise.all([
      this.prisma.client.findUnique({ where: { id: dto.clientId } }),
      this.prisma.loanProduct.findUnique({ where: { id: dto.productId } }),
    ]);

    if (!client) {
      throw new NotFoundException('Socio solicitante no encontrado.');
    }
    if (client.status !== ClientStatus.ACTIVE) {
      throw new BadRequestException(
        'El socio debe encontrarse en estado ACTIVO para solicitar un crédito.',
      );
    }

    if (!product) {
      throw new NotFoundException('Producto de crédito no encontrado.');
    }
    if (product.status !== ProductStatus.ACTIVE) {
      throw new BadRequestException(
        'El producto de crédito seleccionado se encuentra inactivo.',
      );
    }

    const minAmt = Number(product.minAmount);
    const maxAmt = Number(product.maxAmount);
    if (dto.principalAmount < minAmt || dto.principalAmount > maxAmt) {
      throw new BadRequestException(
        `El monto para ${product.name} debe estar entre $${minAmt.toFixed(2)} y $${maxAmt.toFixed(2)}.`,
      );
    }

    const frequency = dto.frequency ?? LoanFrequency.MONTHLY;
    if (frequency === LoanFrequency.MONTHLY) {
      if (dto.termCount < product.minTermMonths || dto.termCount > product.maxTermMonths) {
        throw new BadRequestException(
          `El plazo mensual para ${product.name} debe estar entre ${product.minTermMonths} y ${product.maxTermMonths} meses.`,
        );
      }
    }

    const minContribRatio = Number(product.minContributionRatio);
    if (minContribRatio > 0) {
      const requiredContrib = (dto.principalAmount * minContribRatio) / 100;
      const actualContrib = Number(client.totalContributions);
      if (actualContrib < requiredContrib) {
        throw new BadRequestException(
          `El socio requiere al menos $${requiredContrib.toFixed(2)} en aportaciones (${minContribRatio}% del crédito). Actual: $${actualContrib.toFixed(2)}.`,
        );
      }
    }

    if (dto.disbursementAccountId) {
      const account = await this.prisma.account.findUnique({
        where: { id: dto.disbursementAccountId },
      });
      if (!account || account.clientId !== dto.clientId) {
        throw new BadRequestException(
          'La cuenta de desembolso seleccionada no pertenece al socio.',
        );
      }
      if (account.status !== AccountStatus.ACTIVE) {
        throw new BadRequestException(
          'La cuenta de desembolso debe encontrarse en estado ACTIVO.',
        );
      }
    }

    const interestRate = dto.interestRate ?? Number(product.interestRate);
    const method = dto.amortizationMethod ?? product.defaultAmortizationMethod;
    const firstPaymentDate = dto.firstPaymentDate
      ? new Date(dto.firstPaymentDate)
      : undefined;

    const preview = this.amortizationService.calculateSchedule({
      principalAmount: dto.principalAmount,
      termCount: dto.termCount,
      annualInterestRate: interestRate,
      method,
      frequency,
      firstPaymentDate,
    });

    return this.prisma.$transaction(async (tx) => {
      const loanNumber = await this.generateLoanNumber(tx);

      return tx.loan.create({
        data: {
          loanNumber,
          clientId: dto.clientId,
          productId: dto.productId,
          disbursementAccountId: dto.disbursementAccountId,
          principalAmount: new Prisma.Decimal(dto.principalAmount),
          interestRate: new Prisma.Decimal(interestRate),
          lateFeeRate: product.lateFeeRate,
          graceDays: product.graceDays,
          termCount: dto.termCount,
          frequency,
          amortizationMethod: method,
          totalInterest: new Prisma.Decimal(preview.summary.totalInterest),
          totalPayable: new Prisma.Decimal(preview.summary.totalPayable),
          outstandingPrincipal: new Prisma.Decimal(dto.principalAmount),
          disbursementMethod: DisbursementMethod.ACCOUNT_CREDIT,
          purpose: dto.purpose,
          observations: dto.observations,
          firstPaymentDate,
          status: LoanStatus.PENDING_APPROVAL,
          createdById: userId,
          guarantors: dto.guarantors?.length
            ? {
                create: dto.guarantors.map((g) => ({
                  clientId: g.clientId,
                  fullName: g.fullName.trim().toUpperCase(),
                  identificationNumber: g.identificationNumber.trim(),
                  phone: g.phone?.trim(),
                  relationship: g.relationship.trim(),
                  monthlyIncome:
                    g.monthlyIncome !== undefined
                      ? new Prisma.Decimal(g.monthlyIncome)
                      : undefined,
                })),
              }
            : undefined,
        },
        include: {
          client: {
            select: {
              id: true,
              memberCode: true,
              firstName: true,
              lastName: true,
              identificationNumber: true,
            },
          },
          product: {
            select: { id: true, code: true, name: true },
          },
          guarantors: true,
        },
      });
    });
  }

  async findAll(query: QueryLoanDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.LoanWhereInput = {
      ...(query.status && { status: query.status }),
      ...(query.clientId && { clientId: query.clientId }),
      ...(query.productId && { productId: query.productId }),
      ...(query.search && {
        OR: [
          { loanNumber: { contains: query.search, mode: 'insensitive' } },
          {
            client: {
              OR: [
                { firstName: { contains: query.search, mode: 'insensitive' } },
                { lastName: { contains: query.search, mode: 'insensitive' } },
                { identificationNumber: { contains: query.search, mode: 'insensitive' } },
                { memberCode: { contains: query.search, mode: 'insensitive' } },
              ],
            },
          },
        ],
      }),
    };

    const [items, total, activeAgg, pendingCount, overdueCount] = await Promise.all([
      this.prisma.loan.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          client: {
            select: {
              id: true,
              memberCode: true,
              firstName: true,
              lastName: true,
              identificationNumber: true,
            },
          },
          product: {
            select: { id: true, code: true, name: true },
          },
          disbursementAccount: {
            select: { id: true, accountNumber: true },
          },
        },
      }),
      this.prisma.loan.count({ where }),
      this.prisma.loan.aggregate({
        where: { status: { in: [LoanStatus.ACTIVE, LoanStatus.OVERDUE] } },
        _sum: { outstandingPrincipal: true },
        _count: { id: true },
      }),
      this.prisma.loan.count({ where: { status: LoanStatus.PENDING_APPROVAL } }),
      this.prisma.loan.count({ where: { status: LoanStatus.OVERDUE } }),
    ]);

    return {
      data: items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      summary: {
        activePortfolioBalance: Number(activeAgg._sum.outstandingPrincipal ?? 0),
        activeCount: activeAgg._count.id ?? 0,
        pendingApprovalCount: pendingCount,
        overdueCount,
      },
    };
  }

  async findOne(id: string) {
    const loan = await this.prisma.loan.findUnique({
      where: { id },
      include: {
        client: {
          include: {
            accounts: {
              where: { status: AccountStatus.ACTIVE },
              include: { product: true },
            },
          },
        },
        product: true,
        disbursementAccount: {
          include: { product: true },
        },
        guarantors: true,
        installments: {
          orderBy: { installmentNumber: 'asc' },
        },
        payments: {
          orderBy: { paymentDate: 'desc' },
          include: {
            user: { select: { id: true, firstName: true, lastName: true } },
          },
        },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        approvedBy: { select: { id: true, firstName: true, lastName: true } },
        disbursedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    if (!loan) {
      throw new NotFoundException('Préstamo no encontrado.');
    }

    return loan;
  }

  async approve(id: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM "loans" WHERE id = ${id} FOR UPDATE`;

      const loan = await tx.loan.findUnique({ where: { id } });
      if (!loan) {
        throw new NotFoundException('Préstamo no encontrado.');
      }
      if (loan.status !== LoanStatus.PENDING_APPROVAL) {
        throw new BadRequestException(
          'Solo se pueden aprobar solicitudes en estado Pendiente de Aprobación.',
        );
      }

      return tx.loan.update({
        where: { id },
        data: {
          status: LoanStatus.APPROVED,
          approvedAt: new Date(),
          approvedById: userId,
        },
      });
    });
  }

  async reject(id: string, dto: RejectLoanDto) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM "loans" WHERE id = ${id} FOR UPDATE`;

      const loan = await tx.loan.findUnique({ where: { id } });
      if (!loan) {
        throw new NotFoundException('Préstamo no encontrado.');
      }
      if (loan.status !== LoanStatus.PENDING_APPROVAL) {
        throw new BadRequestException(
          'Solo se pueden rechazar solicitudes en estado Pendiente de Aprobación.',
        );
      }

      return tx.loan.update({
        where: { id },
        data: {
          status: LoanStatus.REJECTED,
          rejectionReason: dto.reason.trim(),
        },
      });
    });
  }

  async cancel(id: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM "loans" WHERE id = ${id} FOR UPDATE`;

      const loan = await tx.loan.findUnique({ where: { id } });
      if (!loan) {
        throw new NotFoundException('Préstamo no encontrado.');
      }
      if (
        loan.status !== LoanStatus.PENDING_APPROVAL &&
        loan.status !== LoanStatus.APPROVED
      ) {
        throw new BadRequestException(
          'Solo se pueden anular préstamos antes de su desembolso.',
        );
      }

      return tx.loan.update({
        where: { id },
        data: { status: LoanStatus.CANCELLED },
      });
    });
  }

  async disburse(id: string, userId: string, dto: DisburseLoanDto) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM "loans" WHERE id = ${id} FOR UPDATE`;

      const loan = await tx.loan.findUnique({
        where: { id },
        include: { client: true },
      });

      if (!loan) {
        throw new NotFoundException('Préstamo no encontrado.');
      }
      if (loan.status !== LoanStatus.APPROVED) {
        throw new BadRequestException(
          'El préstamo debe estar APROBADO para poder desembolsarse.',
        );
      }

      const accountId = dto.disbursementAccountId ?? loan.disbursementAccountId;
      if (!accountId) {
        throw new BadRequestException(
          'Debe seleccionar una cuenta de ahorros activa para acreditar el desembolso.',
        );
      }

      await tx.$executeRaw`SELECT id FROM "accounts" WHERE id = ${accountId} FOR UPDATE`;
      const account = await tx.account.findUnique({
        where: { id: accountId },
        include: { client: true },
      });

      if (!account) {
        throw new NotFoundException('Cuenta de ahorros de desembolso no encontrada.');
      }
      if (account.clientId !== loan.clientId) {
        throw new BadRequestException(
          'La cuenta seleccionada no pertenece al socio titular del préstamo.',
        );
      }
      if (account.status !== AccountStatus.ACTIVE) {
        throw new BadRequestException(
          'La cuenta de desembolso debe encontrarse en estado ACTIVO.',
        );
      }
      if (account.client.status !== ClientStatus.ACTIVE) {
        throw new BadRequestException(
          'El socio titular debe encontrarse en estado ACTIVO.',
        );
      }

      const firstPaymentDate = dto.firstPaymentDate
        ? new Date(dto.firstPaymentDate)
        : loan.firstPaymentDate ?? undefined;

      const scheduleResult = this.amortizationService.calculateSchedule({
        principalAmount: Number(loan.principalAmount),
        termCount: loan.termCount,
        annualInterestRate: Number(loan.interestRate),
        method: loan.amortizationMethod,
        frequency: loan.frequency,
        firstPaymentDate,
      });

      await tx.loanInstallment.createMany({
        data: scheduleResult.schedule.map((item) => ({
          loanId: loan.id,
          installmentNumber: item.installmentNumber,
          dueDate: new Date(item.dueDate),
          principalAmount: new Prisma.Decimal(item.principalAmount),
          interestAmount: new Prisma.Decimal(item.interestAmount),
          totalAmount: new Prisma.Decimal(item.totalAmount),
          remainingBalance: new Prisma.Decimal(item.remainingBalance),
          status: InstallmentStatus.PENDING,
        })),
      });

      await tx.account.update({
        where: { id: account.id },
        data: {
          balance: { increment: loan.principalAmount },
        },
      });

      await tx.movement.create({
        data: {
          type: MovementType.LOAN_DISBURSEMENT,
          amount: loan.principalAmount,
          accountId: account.id,
          cashRegisterId: null,
          userId,
          observations:
            dto.observations?.trim() ||
            `Desembolso de préstamo ${loan.loanNumber}`,
        },
      });

      await tx.loan.update({
        where: { id: loan.id },
        data: {
          status: LoanStatus.ACTIVE,
          disbursementMethod: DisbursementMethod.ACCOUNT_CREDIT,
          disbursementAccountId: account.id,
          disbursedAt: new Date(),
          disbursedById: userId,
          firstPaymentDate: scheduleResult.schedule[0]
            ? new Date(scheduleResult.schedule[0].dueDate)
            : firstPaymentDate,
          totalInterest: new Prisma.Decimal(scheduleResult.summary.totalInterest),
          totalPayable: new Prisma.Decimal(scheduleResult.summary.totalPayable),
        },
      });
    });

    return this.findOne(id);
  }

  async exportSchedule(id: string, format: 'pdf' | 'xlsx', res: Response) {
    const loan = await this.findOne(id);

    const scheduleRows =
      loan.installments.length > 0
        ? loan.installments.map((inst) => ({
            installmentNumber: inst.installmentNumber,
            dueDate: inst.dueDate.toISOString().split('T')[0],
            principalAmount: Number(inst.principalAmount).toFixed(2),
            interestAmount: Number(inst.interestAmount).toFixed(2),
            totalAmount: Number(inst.totalAmount).toFixed(2),
            remainingBalance: Number(inst.remainingBalance).toFixed(2),
            status: inst.status,
          }))
        : this.amortizationService
            .calculateSchedule({
              principalAmount: Number(loan.principalAmount),
              termCount: loan.termCount,
              annualInterestRate: Number(loan.interestRate),
              method: loan.amortizationMethod,
              frequency: loan.frequency,
              firstPaymentDate: loan.firstPaymentDate ?? undefined,
            })
            .schedule.map((item) => ({
              installmentNumber: item.installmentNumber,
              dueDate: item.dueDate,
              principalAmount: item.principalAmount.toFixed(2),
              interestAmount: item.interestAmount.toFixed(2),
              totalAmount: item.totalAmount.toFixed(2),
              remainingBalance: item.remainingBalance.toFixed(2),
              status: 'PROYECTADA',
            }));

    const columns: ExportColumn[] = [
      { header: 'N° Cuota', key: 'installmentNumber', align: 'center', width: 10 },
      { header: 'Fecha Vencimiento', key: 'dueDate', align: 'center', width: 18 },
      { header: 'Capital ($)', key: 'principalAmount', align: 'right', width: 15 },
      { header: 'Interés ($)', key: 'interestAmount', align: 'right', width: 15 },
      { header: 'Cuota Total ($)', key: 'totalAmount', align: 'right', width: 16 },
      { header: 'Saldo Capital ($)', key: 'remainingBalance', align: 'right', width: 18 },
      { header: 'Estado', key: 'status', align: 'center', width: 14 },
    ];

    const title = `Tabla de Amortización - ${loan.loanNumber} (${loan.client.lastName} ${loan.client.firstName})`;

    if (format === 'xlsx') {
      const buffer = await this.exportService.generateExcel(
        columns,
        scheduleRows,
        loan.loanNumber,
      );
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="amortizacion-${loan.loanNumber}.xlsx"`,
      );
      return res.send(buffer);
    }

    const buffer = await this.exportService.generatePdf(title, columns, scheduleRows);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="amortizacion-${loan.loanNumber}.pdf"`,
    );
    return res.send(buffer);
  }
}
