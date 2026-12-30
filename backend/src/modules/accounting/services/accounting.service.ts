import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  InstallmentStatus,
  LoanStatus,
  Prisma,
  ProductType,
} from '@prisma/client';
import { formatEcuadorDateYMD } from '../../../common/utils/date.util';
import { PrismaService } from '../../../prisma/prisma.service';
import { CreateAccountingAccountDto } from '../dto/create-accounting-account.dto';
import { CreateBankCreditNoteDto } from '../dto/create-bank-credit-note.dto';
import { QueryAccountingAccountDto } from '../dto/query-accounting-account.dto';
import { UpdateAccountingAccountDto } from '../dto/update-accounting-account.dto';

const ACCOUNT_SELECT = {
  id: true,
  code: true,
  name: true,
  type: true,
  level: true,
  parentId: true,
  isDetail: true,
  allowManual: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  parent: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
  _count: {
    select: {
      children: true,
    },
  },
} satisfies Prisma.AccountingAccountSelect;

const MS_PER_DAY = 1000 * 60 * 60 * 24;

const MATURITY_BANDS = [
  { suffix: '05', label: 'DE 1 A 30 DÍAS' },
  { suffix: '10', label: 'DE 31 A 90 DÍAS' },
  { suffix: '15', label: 'DE 91 A 180 DÍAS' },
  { suffix: '20', label: 'DE 181 A 360 DÍAS' },
  { suffix: '25', label: 'DE MÁS DE 360 DÍAS' },
] as const;

const CONSUMPTION_OVERDUE_BANDS = [
  { suffix: '05', label: 'DE 1 A 30 DÍAS' },
  { suffix: '10', label: 'DE 31 A 90 DÍAS' },
  { suffix: '15', label: 'DE 91 A 180 DÍAS' },
  { suffix: '20', label: 'DE 181 A 270 DÍAS' },
  { suffix: '25', label: 'DE MÁS DE 270 DÍAS' },
] as const;

function maturityBand(days: number, use270Cap = false): string {
  if (days <= 30) return '05';
  if (days <= 90) return '10';
  if (days <= 180) return '15';
  if (days <= (use270Cap ? 270 : 360)) return '20';
  return '25';
}

function toUtcDayMs(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

@Injectable()
export class AccountingService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllAccounts(query: QueryAccountingAccountDto) {
    const where: Prisma.AccountingAccountWhereInput = {
      ...(query.type && { type: query.type }),
      ...(query.isDetail !== undefined && { isDetail: query.isDetail }),
      ...(query.isActive !== undefined && { isActive: query.isActive }),
      ...(query.search && {
        OR: [
          { code: { contains: query.search, mode: 'insensitive' } },
          { name: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    return this.prisma.accountingAccount.findMany({
      where,
      select: ACCOUNT_SELECT,
      orderBy: { code: 'asc' },
    });
  }

  async findAccountById(id: string) {
    const account = await this.prisma.accountingAccount.findUnique({
      where: { id },
      select: ACCOUNT_SELECT,
    });

    if (!account) {
      throw new NotFoundException('Cuenta contable no encontrada.');
    }

    return account;
  }

  async createAccount(dto: CreateAccountingAccountDto) {
    const existing = await this.prisma.accountingAccount.findUnique({
      where: { code: dto.code },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        `Ya existe una cuenta contable con el código ${dto.code}.`,
      );
    }

    let level = dto.level ?? 1;
    let resolvedType = dto.type;

    if (dto.parentId) {
      const parent = await this.prisma.accountingAccount.findUnique({
        where: { id: dto.parentId },
        select: {
          id: true,
          code: true,
          type: true,
          level: true,
          isDetail: true,
        },
      });

      if (!parent) {
        throw new NotFoundException('Cuenta padre no encontrada.');
      }

      if (parent.isDetail) {
        throw new BadRequestException(
          'No se puede crear una subcuenta debajo de una cuenta de detalle.',
        );
      }

      if (!dto.code.startsWith(parent.code)) {
        throw new BadRequestException(
          `El código debe iniciar con el prefijo de la cuenta padre (${parent.code}).`,
        );
      }

      if (parent.type !== dto.type) {
        throw new BadRequestException(
          'El tipo de la subcuenta debe coincidir con el tipo de la cuenta padre.',
        );
      }

      level = parent.level + 1;
      resolvedType = parent.type;
    }

    return this.prisma.accountingAccount.create({
      data: {
        code: dto.code,
        name: dto.name,
        type: resolvedType,
        level,
        parentId: dto.parentId ?? null,
        isDetail: dto.isDetail ?? Boolean(dto.parentId),
        allowManual: dto.allowManual ?? Boolean(dto.isDetail ?? dto.parentId),
      },
      select: ACCOUNT_SELECT,
    });
  }

  async updateAccount(id: string, dto: UpdateAccountingAccountDto) {
    const existing = await this.prisma.accountingAccount.findUnique({
      where: { id },
      select: {
        id: true,
        isDetail: true,
        _count: { select: { children: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException('Cuenta contable no encontrada.');
    }

    if (dto.isDetail === true && existing._count.children > 0) {
      throw new BadRequestException(
        'No se puede marcar como cuenta de detalle una cuenta que tiene subcuentas.',
      );
    }

    if (dto.isActive === false && existing._count.children > 0) {
      const activeChildren = await this.prisma.accountingAccount.count({
        where: { parentId: id, isActive: true },
      });
      if (activeChildren > 0) {
        throw new BadRequestException(
          'No se puede desactivar una cuenta que todavía tiene subcuentas activas.',
        );
      }
    }

    return this.prisma.accountingAccount.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.isDetail !== undefined && { isDetail: dto.isDetail }),
        ...(dto.allowManual !== undefined && { allowManual: dto.allowManual }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
      select: ACCOUNT_SELECT,
    });
  }

  async getBalanceSheet() {
    const [
      activeLoans,
      accounts,
      openCashRegisters,
      loanPayments,
      sfpsBankAccounts,
      bankNoteTotals,
    ] = await Promise.all([
        this.prisma.loan.findMany({
          where: {
            status: { in: [LoanStatus.ACTIVE, LoanStatus.OVERDUE] },
          },
          select: {
            id: true,
            loanNumber: true,
            status: true,
            principalAmount: true,
            outstandingPrincipal: true,
            disbursementMethod: true,
            disbursedAt: true,
            product: {
              select: {
                code: true,
                name: true,
                accountingPortfolio: true,
                accountingOverdue: true,
              },
            },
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
              select: {
                dueDate: true,
                principalAmount: true,
                paidPrincipal: true,
                interestAmount: true,
                paidInterest: true,
              },
            },
            client: { select: { firstName: true, lastName: true } },
          },
          orderBy: { loanNumber: 'asc' },
        }),
        this.prisma.account.findMany({
          select: {
            balance: true,
            product: { select: { code: true, name: true, type: true } },
          },
        }),
        this.prisma.cashRegister.findMany({
          where: { status: 'OPEN' },
          select: { openingBalance: true },
        }),
        this.prisma.loanPayment.findMany({
          select: {
            interestPaid: true,
            lateFeePaid: true,
            loan: {
              select: {
                product: { select: { accountingPortfolio: true } },
              },
            },
          },
        }),
        this.prisma.accountingAccount.findMany({
          where: {
            code: { startsWith: '110320' },
            level: 5,
            isActive: true,
          },
          select: { id: true, code: true, name: true },
          orderBy: { code: 'asc' },
        }),
        this.prisma.bankCreditNote.groupBy({
          by: ['bankAccountId'],
          _sum: { amount: true },
        }),
      ]);

    const sum = (items: number[]) =>
      Number(items.reduce((acc, v) => acc + v, 0).toFixed(2));

    const parseAccountEntry = (
      raw: string | null | undefined,
      fallbackCode: string,
      fallbackName: string,
    ): { code: string; name: string } => {
      if (!raw) return { code: fallbackCode, name: fallbackName };
      const idx = raw.indexOf(' - ');
      if (idx === -1) return { code: raw.trim(), name: fallbackName };
      return {
        code: raw.slice(0, idx).trim(),
        name: raw.slice(idx + 3).trim(),
      };
    };

    const [todayY, todayM, todayD] = formatEcuadorDateYMD(new Date())
      .split('-')
      .map(Number);
    const todayMs = Date.UTC(todayY, todayM - 1, todayD);

    const portfolioGroups = new Map<
      string,
      { code: string; name: string; amount: number; bands: Map<string, number> }
    >();

    const addBandAmount = (
      entry: { code: string; name: string },
      band: string,
      amount: number,
    ) => {
      if (amount <= 0) return;
      let group = portfolioGroups.get(entry.code);
      if (!group) {
        group = {
          code: entry.code,
          name: entry.name,
          amount: 0,
          bands: new Map<string, number>(),
        };
        portfolioGroups.set(entry.code, group);
      }
      group.amount = Number((group.amount + amount).toFixed(2));
      group.bands.set(
        band,
        Number(((group.bands.get(band) ?? 0) + amount).toFixed(2)),
      );
    };

    let interestReceivableConsumo = 0;
    let interestReceivableMicro = 0;

    for (const loan of activeLoans) {
      const currentEntry = parseAccountEntry(
        loan.product.accountingPortfolio,
        '1402',
        'Cartera de crédito de consumo por vencer',
      );
      const overdueEntry = parseAccountEntry(
        loan.product.accountingOverdue,
        '1450',
        'Cartera de crédito de consumo vencida',
      );
      const isMicro = currentEntry.code.startsWith('1404');
      const pendingInstallments = loan.installments ?? [];

      if (pendingInstallments.length > 0) {
        for (const inst of pendingInstallments) {
          const remaining = Number(
            (Number(inst.principalAmount) - Number(inst.paidPrincipal)).toFixed(
              2,
            ),
          );
          const diffDays = Math.round(
            (toUtcDayMs(new Date(inst.dueDate)) - todayMs) / MS_PER_DAY,
          );
          if (remaining > 0) {
            if (diffDays < 0) {
              const use270Cap = overdueEntry.code === '1450';
              addBandAmount(
                overdueEntry,
                maturityBand(Math.abs(diffDays), use270Cap),
                remaining,
              );
            } else {
              addBandAmount(currentEntry, maturityBand(diffDays), remaining);
            }
          }

          if (diffDays < 0) {
            const pendingInterest = Number(
              (
                Number(inst.interestAmount ?? 0) -
                Number(inst.paidInterest ?? 0)
              ).toFixed(2),
            );
            if (pendingInterest > 0) {
              if (isMicro) {
                interestReceivableMicro = Number(
                  (interestReceivableMicro + pendingInterest).toFixed(2),
                );
              } else {
                interestReceivableConsumo = Number(
                  (interestReceivableConsumo + pendingInterest).toFixed(2),
                );
              }
            }
          }
        }
      } else {
        const isOverdue = loan.status === LoanStatus.OVERDUE;
        const entry = isOverdue ? overdueEntry : currentEntry;
        addBandAmount(entry, '05', Number(loan.outstandingPrincipal));
      }
    }

    const sortedGroups = Array.from(portfolioGroups.values()).sort((a, b) =>
      a.code.localeCompare(b.code),
    );
    const totalPortfolio = sum(sortedGroups.map((g) => g.amount));
    const totalDisbursed = sum(
      activeLoans.map((l) => Number(l.principalAmount)),
    );

    const portfolioLines: Array<{
      code: string;
      name: string;
      amount: number;
      isDerived: boolean;
      level: number;
      isGroup: boolean;
    }> = [
      {
        code: '14',
        name: 'CARTERA DE CRÉDITOS',
        amount: totalPortfolio,
        isDerived: false,
        level: 2,
        isGroup: true,
      },
    ];

    if (sortedGroups.length > 0) {
      for (const group of sortedGroups) {
        portfolioLines.push({
          code: group.code,
          name: group.name.toUpperCase(),
          amount: group.amount,
          isDerived: false,
          level: 3,
          isGroup: true,
        });
        const bands =
          group.code === '1450' ? CONSUMPTION_OVERDUE_BANDS : MATURITY_BANDS;
        for (const band of bands) {
          portfolioLines.push({
            code: `${group.code}${band.suffix}`,
            name: band.label,
            amount: group.bands.get(band.suffix) ?? 0,
            isDerived: false,
            level: 4,
            isGroup: false,
          });
        }
      }
    } else {
      portfolioLines.push({
        code: '1402',
        name: 'CARTERA DE CRÉDITO DE CONSUMO POR VENCER',
        amount: 0,
        isDerived: false,
        level: 3,
        isGroup: true,
      });
    }

    const savingsBalance = sum(
      accounts
        .filter((a) => a.product.type === ProductType.SAVINGS)
        .map((a) => Number(a.balance)),
    );
    const programmedSavingsBalance = sum(
      accounts
        .filter((a) => a.product.type === ProductType.PROGRAMMED_SAVINGS)
        .map((a) => Number(a.balance)),
    );
    const termDepositBalance = sum(
      accounts
        .filter((a) => a.product.type === ProductType.TERM_DEPOSIT)
        .map((a) => Number(a.balance)),
    );
    const contributionBalance = sum(
      accounts
        .filter((a) => a.product.type === ProductType.CONTRIBUTION)
        .map((a) => Number(a.balance)),
    );

    let interestCollectedConsumo = 0;
    let interestCollectedMicro = 0;
    let lateFeeCollected = 0;
    for (const payment of loanPayments) {
      const entry = parseAccountEntry(
        payment.loan?.product?.accountingPortfolio,
        '1402',
        'Cartera de crédito de consumo por vencer',
      );
      const interestAmt = Number(payment.interestPaid ?? 0);
      const lateFeeAmt = Number(payment.lateFeePaid ?? 0);
      if (entry.code.startsWith('1404')) {
        interestCollectedMicro = Number(
          (interestCollectedMicro + interestAmt).toFixed(2),
        );
      } else {
        interestCollectedConsumo = Number(
          (interestCollectedConsumo + interestAmt).toFixed(2),
        );
      }
      lateFeeCollected = Number((lateFeeCollected + lateFeeAmt).toFixed(2));
    }

    const interestReceivable = Number(
      (interestReceivableConsumo + interestReceivableMicro).toFixed(2),
    );
    const interestCollected = Number(
      (
        interestCollectedConsumo +
        interestCollectedMicro +
        lateFeeCollected
      ).toFixed(2),
    );
    const totalIncome = Number(
      (interestCollected + interestReceivable).toFixed(2),
    );

    const bankBalanceById = new Map<string, number>();
    for (const row of bankNoteTotals) {
      bankBalanceById.set(
        row.bankAccountId,
        Number(Number(row._sum.amount ?? 0).toFixed(2)),
      );
    }
    const sfpsBankTotal = sum(
      sfpsBankAccounts.map((acc) => bankBalanceById.get(acc.id) ?? 0),
    );

    const totalLiabilities = Number(
      (savingsBalance + programmedSavingsBalance + termDepositBalance).toFixed(
        2,
      ),
    );
    const totalEquity = Number((contributionBalance + totalIncome).toFixed(2));
    const totalLiabilitiesAndEquity = Number(
      (totalLiabilities + totalEquity).toFixed(2),
    );
    // Keep 110105 unaffected by accrued receivable interest (its counterpart is 3603) and subtract bank balances.
    const estimatedAvailableFunds = Number(
      (
        totalLiabilities +
        contributionBalance +
        interestCollected -
        totalPortfolio -
        sfpsBankTotal
      ).toFixed(2),
    );
    const totalAssets = Number(
      (
        estimatedAvailableFunds +
        sfpsBankTotal +
        totalPortfolio +
        interestReceivable
      ).toFixed(2),
    );

    const openCashBalance = sum(
      openCashRegisters.map((r) => Number(r.openingBalance)),
    );

    const receivableLines = [
      {
        code: '16',
        name: 'CUENTAS POR COBRAR',
        amount: interestReceivable,
        isDerived: false,
        level: 2,
        isGroup: true,
      },
      {
        code: '1603',
        name: 'INTERESES POR COBRAR DE CARTERA DE CRÉDITOS',
        amount: interestReceivable,
        isDerived: false,
        level: 3,
        isGroup: true,
      },
      {
        code: '160310',
        name: 'CARTERA DE CRÉDITO DE CONSUMO',
        amount: interestReceivableConsumo,
        isDerived: false,
        level: 4,
        isGroup: false,
      },
      {
        code: '160320',
        name: 'CARTERA DE MICROCRÉDITO',
        amount: interestReceivableMicro,
        isDerived: false,
        level: 4,
        isGroup: false,
      },
    ];

    const sfpsLines =
      sfpsBankAccounts.length > 0
        ? [
            {
              code: '1103',
              name: 'BANCOS Y OTRAS INSTITUCIONES FINANCIERAS',
              amount: sfpsBankTotal,
              isDerived: false,
              level: 3,
              isGroup: true,
            },
            {
              code: '110320',
              name: 'ENTIDADES DEL SECTOR FINANCIERO POPULAR Y SOLIDARIO',
              amount: sfpsBankTotal,
              isDerived: false,
              level: 4,
              isGroup: true,
            },
            ...sfpsBankAccounts.map((acc) => ({
              code: acc.code,
              name: acc.name,
              amount: bankBalanceById.get(acc.id) ?? 0,
              isDerived: false,
              level: 5,
              isGroup: false,
            })),
          ]
        : [];

    const assets = [
      {
        code: '110105',
        name: 'Fondos Disponibles (Caja / Bancos) — estimado',
        amount: estimatedAvailableFunds,
        isDerived: true,
        level: 2,
        isGroup: false,
      },
      ...sfpsLines,
      ...portfolioLines,
      ...receivableLines,
    ];

    const liabilities = [
      {
        code: '21013501',
        name: 'Ahorro Capital de Trabajo',
        amount: savingsBalance,
        isDerived: false,
      },
      ...(programmedSavingsBalance > 0
        ? [
            {
              code: '21013502',
              name: 'Ahorro Programado',
              amount: programmedSavingsBalance,
              isDerived: false,
            },
          ]
        : []),
      ...(termDepositBalance > 0
        ? [
            {
              code: '210305',
              name: 'Depósitos a Plazo',
              amount: termDepositBalance,
              isDerived: false,
            },
          ]
        : []),
    ];

    const equity = [
      {
        code: '3103',
        name: 'Aportes de socios',
        amount: contributionBalance,
        isDerived: false,
      },
      {
        code: '3603',
        name: 'Utilidad o excedente del ejercicio',
        amount: totalIncome,
        isDerived: false,
      },
    ];

    const incomeConsumo = Number(
      (interestCollectedConsumo + interestReceivableConsumo).toFixed(2),
    );
    const incomeMicro = Number(
      (interestCollectedMicro + interestReceivableMicro).toFixed(2),
    );

    const income = [
      {
        code: '51',
        name: 'INTERESES Y DESCUENTOS GANADOS',
        amount: totalIncome,
        isDerived: false,
        level: 2,
        isGroup: true,
      },
      {
        code: '5104',
        name: 'INTERESES Y DESCUENTOS DE CARTERA DE CRÉDITOS',
        amount: totalIncome,
        isDerived: false,
        level: 3,
        isGroup: true,
      },
      {
        code: '510410',
        name: 'CARTERA DE CRÉDITO DE CONSUMO',
        amount: incomeConsumo,
        isDerived: false,
        level: 4,
        isGroup: false,
      },
      {
        code: '510420',
        name: 'CARTERA DE MICROCRÉDITO',
        amount: incomeMicro,
        isDerived: false,
        level: 4,
        isGroup: false,
      },
      {
        code: '510450',
        name: 'DE MORA',
        amount: lateFeeCollected,
        isDerived: false,
        level: 4,
        isGroup: false,
      },
    ];

    return {
      generatedAt: new Date().toISOString(),
      equationBalanced:
        Math.abs(totalAssets - totalLiabilitiesAndEquity) < 0.01,
      totals: {
        assets: totalAssets,
        liabilities: totalLiabilities,
        equity: totalEquity,
        liabilitiesAndEquity: totalLiabilitiesAndEquity,
        disbursedLoans: totalDisbursed,
        portfolioOutstanding: totalPortfolio,
        estimatedAvailableFunds,
        openCashBalance,
        interestCollected,
        interestReceivable,
        totalIncome,
      },
      assets,
      liabilities,
      equity,
      income,
      loans: activeLoans.map((l) => ({
        id: l.id,
        loanNumber: l.loanNumber,
        status: l.status,
        productCode: l.product.code,
        productName: l.product.name,
        clientName: `${l.client.lastName} ${l.client.firstName}`.trim(),
        principalAmount: Number(l.principalAmount),
        outstandingPrincipal: Number(l.outstandingPrincipal),
        disbursementMethod: l.disbursementMethod,
        disbursedAt: l.disbursedAt,
      })),
    };
  }

  async listBankCreditNotes() {
    const notes = await this.prisma.bankCreditNote.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        documentNumber: true,
        transactionDate: true,
        amount: true,
        reason: true,
        createdAt: true,
        bankAccount: { select: { id: true, code: true, name: true } },
        account: {
          select: {
            id: true,
            accountNumber: true,
            product: { select: { code: true, name: true } },
            client: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                identificationNumber: true,
              },
            },
          },
        },
        user: { select: { firstName: true, lastName: true } },
      },
    });
    return notes.map((n) => ({ ...n, amount: Number(n.amount) }));
  }

  async createBankCreditNote(dto: CreateBankCreditNoteDto, userId: string) {
    const docNum = dto.documentNumber.trim();
    const [bankAccount, account, existingDoc] = await Promise.all([
      this.prisma.accountingAccount.findUnique({
        where: { id: dto.bankAccountId },
        select: { id: true, code: true, name: true, isDetail: true, isActive: true },
      }),
      this.prisma.account.findUnique({
        where: { id: dto.accountId },
        select: { id: true, accountNumber: true, status: true },
      }),
      this.prisma.bankCreditNote.findUnique({
        where: { documentNumber: docNum },
        select: { id: true },
      }),
    ]);

    if (!bankAccount || !bankAccount.isActive) {
      throw new NotFoundException('Cuenta bancaria contable no encontrada.');
    }
    if (!bankAccount.code.startsWith('1103') || !bankAccount.isDetail) {
      throw new BadRequestException(
        'La cuenta de débito debe ser una cuenta de detalle bajo 1103.',
      );
    }
    if (!account) {
      throw new NotFoundException('Cuenta del socio no encontrada.');
    }
    if (account.status !== 'ACTIVE') {
      throw new BadRequestException('La cuenta del socio no está activa.');
    }
    if (existingDoc) {
      throw new ConflictException(
        `Ya existe una nota de crédito con el documento ${docNum}.`,
      );
    }

    const amountDecimal = new Prisma.Decimal(dto.amount).toDecimalPlaces(2);
    const observations = `NC BANCARIA ${docNum} - ${dto.reason.trim()}`;

    return this.prisma.$transaction(async (tx) => {
      await tx.account.update({
        where: { id: account.id },
        data: { balance: { increment: amountDecimal } },
      });

      const movement = await tx.movement.create({
        data: {
          type: 'DEPOSIT',
          amount: amountDecimal,
          accountId: account.id,
          userId,
          observations,
        },
        select: { id: true },
      });

      const created = await tx.bankCreditNote.create({
        data: {
          documentNumber: docNum,
          bankAccountId: bankAccount.id,
          accountId: account.id,
          movementId: movement.id,
          userId,
          transactionDate: new Date(dto.transactionDate),
          amount: amountDecimal,
          reason: dto.reason.trim(),
        },
        select: {
          id: true,
          documentNumber: true,
          transactionDate: true,
          amount: true,
          reason: true,
          createdAt: true,
          bankAccount: { select: { id: true, code: true, name: true } },
          account: {
            select: {
              id: true,
              accountNumber: true,
              balance: true,
              product: { select: { code: true, name: true } },
              client: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  identificationNumber: true,
                },
              },
            },
          },
        },
      });

      return {
        ...created,
        amount: Number(created.amount),
        account: {
          ...created.account,
          balance: Number(created.account.balance),
        },
      };
    });
  }
}
