import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { OpenCashRegisterDto } from '../dto/open-cash-register.dto';
import { CloseCashRegisterDto } from '../dto/close-cash-register.dto';

@Injectable()
export class CashRegistersService {
  constructor(private readonly prisma: PrismaService) {}

  async open(userId: string, dto: OpenCashRegisterDto) {
    return this.prisma.$transaction(async (tx) => {
      const activeRegister = await tx.cashRegister.findFirst({
        where: { userId, status: 'OPEN' },
      });

      if (activeRegister) {
        throw new ConflictException('Ya tienes una caja abierta.');
      }

      return tx.cashRegister.create({
        data: {
          userId,
          openingBalance: new Prisma.Decimal(dto.openingBalance),
          observations: dto.observations,
        },
      });
    });
  }

  async close(userId: string, dto: CloseCashRegisterDto) {
    return this.prisma.$transaction(async (tx) => {
      const activeRegister = await tx.cashRegister.findFirst({
        where: { userId, status: 'OPEN' },
        include: {
          movements: true,
          loanPayments: true,
        },
      });

      if (!activeRegister) {
        throw new NotFoundException(
          'No tienes ninguna caja abierta para cerrar.',
        );
      }

      const openingBalance = new Prisma.Decimal(activeRegister.openingBalance);
      let totalDeposits = new Prisma.Decimal(0);
      let totalWithdrawals = new Prisma.Decimal(0);

      for (const m of activeRegister.movements) {
        const amount = new Prisma.Decimal(m.amount);
        if (m.type === 'DEPOSIT') {
          totalDeposits = totalDeposits.plus(amount);
        } else if (m.type === 'WITHDRAWAL') {
          totalWithdrawals = totalWithdrawals.plus(amount);
        }
      }

      const totalLoanPayments = (activeRegister.loanPayments ?? []).reduce(
        (sum, p) =>
          p.paymentMethod === 'CASH'
            ? sum.plus(new Prisma.Decimal(p.totalAmount))
            : sum,
        new Prisma.Decimal(0),
      );

      const closingBalance = openingBalance
        .plus(totalDeposits)
        .plus(totalLoanPayments)
        .minus(totalWithdrawals)
        .toDecimalPlaces(2);

      return tx.cashRegister.update({
        where: { id: activeRegister.id },
        data: {
          status: 'CLOSED',
          closedAt: new Date(),
          closingBalance,
          observations: dto.observations || activeRegister.observations,
        },
      });
    });
  }

  async getCurrent(userId: string) {
    const register = await this.prisma.cashRegister.findFirst({
      where: { userId, status: 'OPEN' },
      include: {
        movements: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: {
            account: true,
          },
        },
      },
    });

    if (!register) {
      throw new NotFoundException('No tienes una caja abierta actualmente.');
    }

    return register;
  }
}
