import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(userId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      totalClients,
      clientsGenderGroups,
      activeAccounts,
      totalUsers,
      todayDepositsAgg,
      todayWithdrawalsAgg,
      currentCashRegister,
      recentMovements,
      activeLoansAgg,
      overdueLoansAgg,
      todayLoanPaymentsAgg,
    ] = await Promise.all([
      this.prisma.client.count(),
      this.prisma.client.groupBy({
        by: ['gender'],
        _count: { _all: true },
      }),
      this.prisma.account.count({ where: { status: 'ACTIVE' } }),
      this.prisma.user.count(),
      this.prisma.movement.aggregate({
        _sum: { amount: true },
        _count: { id: true },
        where: {
          type: 'DEPOSIT',
          createdAt: { gte: today },
        },
      }),
      this.prisma.movement.aggregate({
        _sum: { amount: true },
        _count: { id: true },
        where: {
          type: 'WITHDRAWAL',
          createdAt: { gte: today },
        },
      }),
      this.prisma.cashRegister.findFirst({
        where: {
          userId,
          status: 'OPEN',
        },
        include: {
          movements: true,
          loanPayments: true,
        },
      }),
      this.prisma.movement.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          account: {
            include: {
              client: true,
            },
          },
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
      }),
      this.prisma.loan.aggregate({
        _sum: { outstandingPrincipal: true },
        _count: { id: true },
        where: {
          status: { in: ['ACTIVE', 'OVERDUE'] },
        },
      }),
      this.prisma.loan.aggregate({
        _sum: { outstandingPrincipal: true },
        _count: { id: true },
        where: {
          status: 'OVERDUE',
        },
      }),
      this.prisma.loanPayment.aggregate({
        _sum: { totalAmount: true },
        _count: { id: true },
        where: {
          paymentDate: { gte: today },
        },
      }),
    ]);

    let cashRegisterBalance = 0;
    if (currentCashRegister) {
      const opening = Number(currentCashRegister.openingBalance);
      const deposits = currentCashRegister.movements
        .filter((m) => m.type === 'DEPOSIT')
        .reduce((sum, m) => sum + Number(m.amount), 0);
      const withdrawals = currentCashRegister.movements
        .filter((m) => m.type === 'WITHDRAWAL')
        .reduce((sum, m) => sum + Number(m.amount), 0);
      const loanPaymentsCash = (currentCashRegister.loanPayments ?? [])
        .filter((p) => p.paymentMethod === 'CASH')
        .reduce((sum, p) => sum + Number(p.totalAmount), 0);
      cashRegisterBalance = opening + deposits + loanPaymentsCash - withdrawals;
    }

    let male = 0;
    let female = 0;
    let unspecified = 0;
    for (const row of clientsGenderGroups) {
      const key = row.gender?.trim().toUpperCase();
      if (key === 'MASCULINO' || key === 'M') male += row._count._all;
      else if (key === 'FEMENINO' || key === 'F') female += row._count._all;
      else unspecified += row._count._all;
    }

    return {
      totalClients,
      clientsByGender: { male, female, unspecified },
      activeAccounts,
      totalUsers,
      todayDeposits: {
        total: Number(todayDepositsAgg._sum.amount || 0),
        count: todayDepositsAgg._count.id || 0,
      },
      todayWithdrawals: {
        total: Number(todayWithdrawalsAgg._sum.amount || 0),
        count: todayWithdrawalsAgg._count.id || 0,
      },
      loanPortfolio: {
        activeCount: activeLoansAgg._count.id || 0,
        activeBalance: Number(activeLoansAgg._sum.outstandingPrincipal || 0),
        overdueCount: overdueLoansAgg._count.id || 0,
        overdueBalance: Number(overdueLoansAgg._sum.outstandingPrincipal || 0),
        todayPaymentsTotal: Number(todayLoanPaymentsAgg._sum.totalAmount || 0),
        todayPaymentsCount: todayLoanPaymentsAgg._count.id || 0,
      },
      currentCashRegister: currentCashRegister
        ? {
            id: currentCashRegister.id,
            status: currentCashRegister.status,
            openingBalance: Number(currentCashRegister.openingBalance),
            currentBalance: cashRegisterBalance,
            openedAt: currentCashRegister.openedAt,
            movementsCount: currentCashRegister.movements.length,
          }
        : null,
      recentMovements,
    };
  }
}
