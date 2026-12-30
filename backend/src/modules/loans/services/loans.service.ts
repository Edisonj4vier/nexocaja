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
import { formatEcuadorDateYMD } from '../../../common/utils/date.util';
import { PrismaService } from '../../../prisma/prisma.service';
import { ExportColumn, ExportService } from '../../export/export.service';
import { CreateLoanDto } from '../dto/create-loan.dto';
import { DisburseLoanDto } from '../dto/disburse-loan.dto';
import { QueryLoanDto } from '../dto/query-loan.dto';
import { RejectLoanDto } from '../dto/reject-loan.dto';
import { SimulateLoanDto } from '../dto/simulate-loan.dto';
import {
  AmortizationResult,
  AmortizationService,
} from './amortization.service';

@Injectable()
export class LoansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly amortizationService: AmortizationService,
    private readonly exportService: ExportService,
  ) {}

  async simulate(dto: SimulateLoanDto) {
    let productName: string | undefined;
    let programmedSavingsAmount = 1;
    let clientName: string | undefined;
    let clientIdentification: string | undefined;

    if (dto.clientId) {
      const client = await this.prisma.client.findUnique({
        where: { id: dto.clientId },
        select: { firstName: true, lastName: true, identificationNumber: true },
      });
      if (client) {
        clientName = `${client.lastName} ${client.firstName}`.trim();
        clientIdentification = client.identificationNumber;
      }
    }

    if (dto.productId) {
      const product = await this.prisma.loanProduct.findUnique({
        where: { id: dto.productId },
      });
      if (!product) {
        throw new NotFoundException('Producto de crédito no encontrado.');
      }
      productName = product.name;
      programmedSavingsAmount = Number(product.programmedSavingsAmount ?? 1);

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

    const disbursementDate = new Date();

    const primary = this.amortizationService.calculateSchedule({
      principalAmount: dto.principalAmount,
      termCount: dto.termCount,
      annualInterestRate: dto.interestRate,
      method,
      frequency,
      firstPaymentDate,
      disbursementDate,
      programmedSavingsAmount,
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
        disbursementDate,
        programmedSavingsAmount,
      });
    }

    return {
      productName,
      clientName,
      clientIdentification,
      ...primary,
      comparison,
    };
  }

  private methodLabel(method: AmortizationMethod): string {
    switch (method) {
      case AmortizationMethod.FRENCH:
        return 'Francés (Cuota Fija)';
      case AmortizationMethod.GERMAN:
        return 'Alemán (Capital Fijo)';
      case AmortizationMethod.FLAT:
        return 'Interés Directo (Sobre Capital Inicial)';
      default:
        return String(method);
    }
  }

  private frequencyLabel(frequency: LoanFrequency): string {
    switch (frequency) {
      case LoanFrequency.MONTHLY:
        return 'MENSUAL';
      case LoanFrequency.BIWEEKLY:
        return 'QUINCENAL';
      case LoanFrequency.WEEKLY:
        return 'SEMANAL';
      default:
        return String(frequency);
    }
  }

  private installmentStatusLabel(status: InstallmentStatus): string {
    switch (status) {
      case InstallmentStatus.PAID:
        return 'PAGADA';
      case InstallmentStatus.PARTIAL:
        return 'PARCIAL';
      case InstallmentStatus.OVERDUE:
        return 'VENCIDA';
      case InstallmentStatus.PENDING:
        return 'VIGENTE';
      default:
        return String(status);
    }
  }

  async exportSimulation(
    dto: SimulateLoanDto,
    format: 'pdf' | 'xlsx',
    res: Response,
    userName?: string,
  ) {
    const result = await this.simulate({ ...dto, includeComparison: false });
    const methodLabel = this.methodLabel(result.summary.method);

    if (format === 'xlsx') {
      const columns: ExportColumn[] = [
        {
          header: 'N° Cuota',
          key: 'installmentNumber',
          align: 'center',
          width: 10,
        },
        {
          header: 'Fecha Vencimiento',
          key: 'dueDate',
          align: 'center',
          width: 18,
        },
        { header: 'Días', key: 'days', align: 'center', width: 8 },
        {
          header: 'Capital ($)',
          key: 'principalAmount',
          align: 'right',
          width: 15,
        },
        {
          header: 'Interés ($)',
          key: 'interestAmount',
          align: 'right',
          width: 15,
        },
        {
          header: 'AHPRO ($)',
          key: 'programmedSavingsAmount',
          align: 'right',
          width: 14,
        },
        {
          header: 'Cuota Var. ($)',
          key: 'variableAmount',
          align: 'right',
          width: 14,
        },
        {
          header: 'Cuota Total ($)',
          key: 'totalAmount',
          align: 'right',
          width: 16,
        },
        {
          header: 'Saldo Capital ($)',
          key: 'remainingBalance',
          align: 'right',
          width: 18,
        },
      ];

      const rows = result.schedule.map((item) => ({
        installmentNumber: item.installmentNumber,
        dueDate: item.dueDate,
        days: item.days,
        principalAmount: item.principalAmount.toFixed(2),
        interestAmount: item.interestAmount.toFixed(2),
        programmedSavingsAmount: item.programmedSavingsAmount.toFixed(2),
        variableAmount: item.variableAmount.toFixed(2),
        totalAmount: item.totalAmount.toFixed(2),
        remainingBalance: item.remainingBalance.toFixed(2),
      }));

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

    const schedule = result.schedule;
    const buffer = await this.exportService.generateAmortizationPdf({
      title: `Simulación - ${result.productName ?? 'Crédito'}`,
      isSimulation: true,
      userName,
      clientName: result.clientName,
      clientIdentification: result.clientIdentification,
      productName: result.productName ?? 'CRÉDITO GENERAL',
      frequencyLabel: this.frequencyLabel(result.summary.frequency),
      methodLabel,
      accountOrLoanNumber: 'SIMULACIÓN',
      termCount: result.summary.termCount,
      annualInterestRate: result.summary.annualInterestRate,
      principalAmount: result.summary.principalAmount,
      firstPaymentDate: schedule[0]?.dueDate ?? '-',
      maturityDate: schedule[schedule.length - 1]?.dueDate ?? '-',
      rows: schedule.map((item) => ({
        installmentNumber: item.installmentNumber,
        status: 'PROYECTADA',
        dueDate: item.dueDate,
        days: item.days,
        principalAmount: item.principalAmount,
        interestAmount: item.interestAmount,
        programmedSavingsAmount: item.programmedSavingsAmount,
        variableAmount: item.variableAmount,
        lateFeeAmount: 0,
        totalAmount: item.totalAmount,
        remainingBalance: item.remainingBalance,
        paymentDate: '—',
      })),
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="simulacion-amortizacion.pdf"',
    );
    return res.send(buffer);
  }

  private async generateLoanNumber(
    tx: Prisma.TransactionClient,
  ): Promise<string> {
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
      const parsed = Number.parseInt(parts[2] ?? '0', 10);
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
      if (
        dto.termCount < product.minTermMonths ||
        dto.termCount > product.maxTermMonths
      ) {
        throw new BadRequestException(
          `El plazo mensual para ${product.name} debe estar entre ${product.minTermMonths} y ${product.maxTermMonths} meses.`,
        );
      }
    }

    // El encaje de aportaciones ya no bloquea la solicitud de crédito;
    // el saldo de Ahorro Capital de Trabajo se muestra como referencia informativa.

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

    const programmedSavingsAmount = Number(
      product.programmedSavingsAmount ?? 1,
    );

    const preview = this.amortizationService.calculateSchedule({
      principalAmount: dto.principalAmount,
      termCount: dto.termCount,
      annualInterestRate: interestRate,
      method,
      frequency,
      firstPaymentDate,
      disbursementDate: new Date(),
      programmedSavingsAmount,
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
                {
                  identificationNumber: {
                    contains: query.search,
                    mode: 'insensitive',
                  },
                },
                { memberCode: { contains: query.search, mode: 'insensitive' } },
              ],
            },
          },
        ],
      }),
    };

    const [items, total, activeAgg, pendingCount, overdueCount] =
      await Promise.all([
        this.prisma.loan.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'asc' },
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
        this.prisma.loan.count({
          where: { status: LoanStatus.PENDING_APPROVAL },
        }),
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
        activePortfolioBalance: Number(
          activeAgg._sum.outstandingPrincipal ?? 0,
        ),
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
          orderBy: { paymentDate: 'asc' },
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
        throw new NotFoundException(
          'Cuenta de ahorros de desembolso no encontrada.',
        );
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

      const disbursedAt = new Date();
      const firstPaymentDate = dto.firstPaymentDate
        ? new Date(dto.firstPaymentDate)
        : (loan.firstPaymentDate ?? undefined);

      const scheduleResult = this.amortizationService.calculateSchedule({
        principalAmount: Number(loan.principalAmount),
        termCount: loan.termCount,
        annualInterestRate: Number(loan.interestRate),
        method: loan.amortizationMethod,
        frequency: loan.frequency,
        firstPaymentDate,
        disbursementDate: disbursedAt,
        programmedSavingsAmount: Number(loan.programmedSavingsAmount ?? 1),
      });

      await tx.loanInstallment.createMany({
        data: scheduleResult.schedule.map((item) => ({
          loanId: loan.id,
          installmentNumber: item.installmentNumber,
          dueDate: new Date(item.dueDate),
          principalAmount: new Prisma.Decimal(item.principalAmount),
          interestAmount: new Prisma.Decimal(item.interestAmount),
          programmedSavingsAmount: new Prisma.Decimal(
            item.programmedSavingsAmount,
          ),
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
          disbursedAt,
          disbursedById: userId,
          firstPaymentDate: scheduleResult.schedule[0]
            ? new Date(scheduleResult.schedule[0].dueDate)
            : firstPaymentDate,
          totalInterest: new Prisma.Decimal(
            scheduleResult.summary.totalInterest,
          ),
          totalPayable: new Prisma.Decimal(scheduleResult.summary.totalPayable),
        },
      });
    });

    return this.findOne(id);
  }

  async exportSchedule(id: string, format: 'pdf' | 'xlsx', res: Response) {
    const loan = await this.findOne(id);
    const msPerDay = 1000 * 60 * 60 * 24;
    const toUtcDay = (d: Date) =>
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

    const toEcuadorDay = (d: Date) => {
      const [y, m, day] = formatEcuadorDateYMD(d).split('-').map(Number);
      return Date.UTC(y, m - 1, day);
    };

    const pdfRows =
      loan.installments.length > 0
        ? loan.installments.map((inst, idx) => {
            const prevMs =
              idx === 0
                ? toEcuadorDay(loan.disbursedAt ?? loan.createdAt)
                : toUtcDay(loan.installments[idx - 1].dueDate);
            const days = Math.max(
              0,
              Math.round((toUtcDay(inst.dueDate) - prevMs) / msPerDay),
            );
            const dueDateStr = inst.dueDate.toISOString().split('T')[0];
            const principalAmt = Number(inst.principalAmount);
            const interestAmt = Number(inst.interestAmount);
            const ahproAmt = Number(inst.programmedSavingsAmount ?? 0);
            const totalAmt = Number(inst.totalAmount);
            // shortcut: derived from total minus components; add a DB column when payments/accounting track it separately.
            const variableAmt = Math.max(
              0,
              Math.round((totalAmt - principalAmt - interestAmt - ahproAmt) * 100) / 100,
            );
            return {
              installmentNumber: inst.installmentNumber,
              status: this.installmentStatusLabel(inst.status),
              dueDate: dueDateStr,
              days,
              principalAmount: principalAmt,
              interestAmount: interestAmt,
              programmedSavingsAmount: ahproAmt,
              variableAmount: variableAmt,
              lateFeeAmount: Number(inst.lateFeeAmount),
              totalAmount: totalAmt,
              remainingBalance: Number(inst.remainingBalance),
              paymentDate: inst.paidAt
                ? formatEcuadorDateYMD(inst.paidAt)
                : '—',
            };
          })
        : this.amortizationService
            .calculateSchedule({
              principalAmount: Number(loan.principalAmount),
              termCount: loan.termCount,
              annualInterestRate: Number(loan.interestRate),
              method: loan.amortizationMethod,
              frequency: loan.frequency,
              firstPaymentDate: loan.firstPaymentDate ?? undefined,
              disbursementDate: loan.disbursedAt ?? loan.createdAt,
              programmedSavingsAmount: Number(
                loan.programmedSavingsAmount ?? 1,
              ),
            })
            .schedule.map((item) => ({
              installmentNumber: item.installmentNumber,
              status: 'PROYECTADA',
              dueDate: item.dueDate,
              days: item.days,
              principalAmount: item.principalAmount,
              interestAmount: item.interestAmount,
              programmedSavingsAmount: item.programmedSavingsAmount,
              variableAmount: item.variableAmount,
              lateFeeAmount: 0,
              totalAmount: item.totalAmount,
              remainingBalance: item.remainingBalance,
              paymentDate: '—',
            }));

    if (format === 'xlsx') {
      const columns: ExportColumn[] = [
        {
          header: 'N° Cuota',
          key: 'installmentNumber',
          align: 'center',
          width: 10,
        },
        {
          header: 'Fecha Vencimiento',
          key: 'dueDate',
          align: 'center',
          width: 18,
        },
        { header: 'Días', key: 'days', align: 'center', width: 8 },
        {
          header: 'Capital ($)',
          key: 'principalAmount',
          align: 'right',
          width: 15,
        },
        {
          header: 'Interés ($)',
          key: 'interestAmount',
          align: 'right',
          width: 15,
        },
        {
          header: 'AHPRO ($)',
          key: 'programmedSavingsAmount',
          align: 'right',
          width: 14,
        },
        {
          header: 'Cuota Var. ($)',
          key: 'variableAmount',
          align: 'right',
          width: 14,
        },
        {
          header: 'Cuota Total ($)',
          key: 'totalAmount',
          align: 'right',
          width: 16,
        },
        {
          header: 'Saldo Capital ($)',
          key: 'remainingBalance',
          align: 'right',
          width: 18,
        },
        { header: 'Estado', key: 'status', align: 'center', width: 14 },
      ];

      const excelRows = pdfRows.map((row) => ({
        installmentNumber: row.installmentNumber,
        dueDate: row.dueDate,
        days: row.days,
        principalAmount: row.principalAmount.toFixed(2),
        interestAmount: row.interestAmount.toFixed(2),
        programmedSavingsAmount: (row.programmedSavingsAmount ?? 0).toFixed(2),
        variableAmount: (row.variableAmount ?? 0).toFixed(2),
        totalAmount: row.totalAmount.toFixed(2),
        remainingBalance: row.remainingBalance.toFixed(2),
        status: row.status,
      }));

      const buffer = await this.exportService.generateExcel(
        columns,
        excelRows,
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

    const methodLabel = this.methodLabel(loan.amortizationMethod);

    const buffer = await this.exportService.generateAmortizationPdf({
      title: `Tabla de Amortización - ${loan.loanNumber}`,
      isSimulation: false,
      clientName: `${loan.client.lastName} ${loan.client.firstName}`.trim(),
      clientIdentification: loan.client.identificationNumber,
      guarantors: loan.guarantors?.map((g) => ({
        fullName: g.fullName,
        identificationNumber: g.identificationNumber,
        relationship: g.relationship,
      })),
      productName: loan.product.name,
      frequencyLabel: this.frequencyLabel(loan.frequency),
      methodLabel,
      accountOrLoanNumber: loan.loanNumber,
      termCount: loan.termCount,
      annualInterestRate: Number(loan.interestRate),
      principalAmount: Number(loan.principalAmount),
      firstPaymentDate: pdfRows[0]?.dueDate ?? '-',
      maturityDate: pdfRows[pdfRows.length - 1]?.dueDate ?? '-',
      rows: pdfRows,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="amortizacion-${loan.loanNumber}.pdf"`,
    );
    return res.send(buffer);
  }
}
