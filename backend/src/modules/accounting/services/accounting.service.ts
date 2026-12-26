import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LoanStatus, Prisma, ProductType } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { CreateAccountingAccountDto } from '../dto/create-accounting-account.dto';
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
    const [activeLoans, accounts, openCashRegisters, interestPayments] =
      await Promise.all([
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
        this.prisma.loanPayment.aggregate({
          _sum: { interestPaid: true, lateFeePaid: true },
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

    const portfolioGroups = new Map<
      string,
      { code: string; name: string; amount: number }
    >();
    for (const loan of activeLoans) {
      const isOverdue = loan.status === LoanStatus.OVERDUE;
      const fallbackCode = isOverdue ? '1450' : '1402';
      const fallbackName = isOverdue
        ? 'Cartera de crédito de consumo vencida'
        : 'Cartera de crédito de consumo por vencer';
      const entry = parseAccountEntry(
        isOverdue
          ? loan.product.accountingOverdue
          : loan.product.accountingPortfolio,
        fallbackCode,
        fallbackName,
      );
      const prev = portfolioGroups.get(entry.code);
      portfolioGroups.set(entry.code, {
        code: entry.code,
        name: prev?.name ?? entry.name,
        amount: Number(
          ((prev?.amount ?? 0) + Number(loan.outstandingPrincipal)).toFixed(2),
        ),
      });
    }

    const portfolioLines =
      portfolioGroups.size > 0
        ? Array.from(portfolioGroups.values()).sort((a, b) =>
            a.code.localeCompare(b.code),
          )
        : [
            {
              code: '1402',
              name: 'Cartera de crédito de consumo por vencer',
              amount: 0,
            },
          ];

    const totalPortfolio = sum(portfolioLines.map((p) => p.amount));
    const totalDisbursed = sum(
      activeLoans.map((l) => Number(l.principalAmount)),
    );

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

    const totalLiabilities = Number(
      (savingsBalance + programmedSavingsBalance + termDepositBalance).toFixed(
        2,
      ),
    );
    const totalEquity = contributionBalance;
    const totalLiabilitiesAndEquity = Number(
      (totalLiabilities + totalEquity).toFixed(2),
    );
    const estimatedAvailableFunds = Number(
      (totalLiabilitiesAndEquity - totalPortfolio).toFixed(2),
    );
    const totalAssets = Number(
      (estimatedAvailableFunds + totalPortfolio).toFixed(2),
    );

    const openCashBalance = sum(
      openCashRegisters.map((r) => Number(r.openingBalance)),
    );
    const interestCollected = Number(
      (
        Number(interestPayments._sum.interestPaid ?? 0) +
        Number(interestPayments._sum.lateFeePaid ?? 0)
      ).toFixed(2),
    );

    const assets = [
      {
        code: '110105',
        name: 'Fondos Disponibles (Caja / Bancos) — estimado',
        amount: estimatedAvailableFunds,
        isDerived: true,
      },
      ...portfolioLines.map((line) => ({
        code: line.code,
        name: line.name,
        amount: line.amount,
        isDerived: false,
      })),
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
      },
      assets,
      liabilities,
      equity,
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
}
