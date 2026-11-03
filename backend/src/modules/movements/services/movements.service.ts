import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { ExportService, ExportColumn } from '../../export/export.service';
import { CreateMovementDto } from '../dto/create-movement.dto';
import { QueryMovementDto } from '../dto/query-movement.dto';
import { Prisma } from '@prisma/client';
import { startOfEcuadorDay, endOfEcuadorDay } from '../../../common/utils/date.util';

@Injectable()
export class MovementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exportService: ExportService,
  ) {}

  private async getActiveRegister(userId: string) {
    const register = await this.prisma.cashRegister.findFirst({
      where: { userId, status: 'OPEN' },
    });
    if (!register) {
      throw new BadRequestException(
        'Debes tener una caja abierta para realizar transacciones.',
      );
    }
    return register;
  }

  async deposit(userId: string, dto: CreateMovementDto) {
    const cashRegister = await this.getActiveRegister(userId);

    const account = await this.prisma.account.findUnique({
      where: { id: dto.accountId },
    });
    if (!account) throw new NotFoundException('Cuenta no encontrada.');
    if (account.status !== 'ACTIVE')
      throw new BadRequestException('La cuenta está inactiva.');

    const movement = await this.prisma.$transaction(async (tx) => {
      const created = await tx.movement.create({
        data: {
          type: 'DEPOSIT',
          amount: dto.amount,
          accountId: account.id,
          cashRegisterId: cashRegister.id,
          userId,
          observations: dto.observations,
        },
      });

      await tx.account.update({
        where: { id: account.id },
        data: {
          balance: {
            increment: dto.amount,
          },
        },
      });

      return created;
    });

    return this.getVoucher(movement.id);
  }

  async withdrawal(userId: string, dto: CreateMovementDto) {
    const cashRegister = await this.getActiveRegister(userId);

    const account = await this.prisma.account.findUnique({
      where: { id: dto.accountId },
    });
    if (!account) throw new NotFoundException('Cuenta no encontrada.');
    if (account.status !== 'ACTIVE')
      throw new BadRequestException('La cuenta está inactiva.');

    if (Number(account.balance) < dto.amount) {
      throw new BadRequestException(
        'Saldo insuficiente en la cuenta para realizar el retiro.',
      );
    }

    const movement = await this.prisma.$transaction(async (tx) => {
      const created = await tx.movement.create({
        data: {
          type: 'WITHDRAWAL',
          amount: dto.amount,
          accountId: account.id,
          cashRegisterId: cashRegister.id,
          userId,
          observations: dto.observations,
        },
      });

      await tx.account.update({
        where: { id: account.id },
        data: {
          balance: {
            decrement: dto.amount,
          },
        },
      });

      return created;
    });

    return this.getVoucher(movement.id);
  }

  async findAll(query: QueryMovementDto) {
    const { page = 1, limit = 10, type, accountId, search, startDate, endDate } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.MovementWhereInput = {
      ...(type && { type }),
      ...(accountId && { accountId }),
      ...(search && {
        OR: [
          { account: { accountNumber: { contains: search, mode: 'insensitive' } } },
          { account: { client: { firstName: { contains: search, mode: 'insensitive' } } } },
          { account: { client: { lastName: { contains: search, mode: 'insensitive' } } } },
          { user: { firstName: { contains: search, mode: 'insensitive' } } },
          { user: { lastName: { contains: search, mode: 'insensitive' } } },
        ],
      }),
      ...((startDate || endDate) && {
        createdAt: {
          ...(startDate && { gte: startOfEcuadorDay(startDate) }),
          ...(endDate && { lte: endOfEcuadorDay(endDate) }),
        },
      }),
    };

    const [total, data] = await Promise.all([
      this.prisma.movement.count({ where }),
      this.prisma.movement.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: { firstName: true, lastName: true },
          },
          account: {
            select: {
              accountNumber: true,
              client: {
                select: {
                  firstName: true,
                  lastName: true,
                  identificationNumber: true,
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async export(query: QueryMovementDto, format: 'excel' | 'pdf') {
    const { type, accountId, search, startDate, endDate } = query;
    const where: Prisma.MovementWhereInput = {
      ...(type && { type }),
      ...(accountId && { accountId }),
      ...(search && {
        OR: [
          { account: { accountNumber: { contains: search, mode: 'insensitive' } } },
          { account: { client: { firstName: { contains: search, mode: 'insensitive' } } } },
          { account: { client: { lastName: { contains: search, mode: 'insensitive' } } } },
          { user: { firstName: { contains: search, mode: 'insensitive' } } },
          { user: { lastName: { contains: search, mode: 'insensitive' } } },
        ],
      }),
      ...((startDate || endDate) && {
        createdAt: {
          ...(startDate && { gte: startOfEcuadorDay(startDate) }),
          ...(endDate && { lte: endOfEcuadorDay(endDate) }),
        },
      }),
    };

    const movements = await this.prisma.movement.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        user: true,
        account: {
          include: { client: true },
        },
      },
    });

    const data = movements.map((m) => ({
      date: m.createdAt.toLocaleString('es-EC', { timeZone: 'America/Guayaquil' }),
      type: m.type === 'DEPOSIT' ? 'Depósito' : 'Retiro',
      accountNumber: m.account.accountNumber,
      client: `${m.account.client.lastName} ${m.account.client.firstName}`,
      amount: `$${Number(m.amount).toFixed(2)}`,
      user: `${m.user.lastName} ${m.user.firstName}`,
    }));

    const columns: ExportColumn[] = [
      { header: 'Fecha', key: 'date', width: 18, align: 'center' },
      { header: 'Tipo', key: 'type', width: 14, align: 'center' },
      { header: 'N° de Cuenta', key: 'accountNumber', width: 18, align: 'left' },
      { header: 'Cliente', key: 'client', width: 30, align: 'left' },
      { header: 'Monto ($)', key: 'amount', width: 14, align: 'right' },
      { header: 'Cajero', key: 'user', width: 22, align: 'left' },
    ];

    if (format === 'excel') {
      return this.exportService.generateExcel(columns, data, 'Movimientos de Caja');
    } else {
      return this.exportService.generatePdf('Reporte de Movimientos', columns, data);
    }
  }

  async getVoucher(movementId: string) {
    const movement = await this.prisma.movement.findUnique({
      where: { id: movementId },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true },
        },
        cashRegister: true,
        account: {
          include: {
            client: true,
            product: true,
          },
        },
      },
    });

    if (!movement) {
      throw new NotFoundException('Movimiento no encontrado.');
    }

    const priorMovements = await this.prisma.movement.findMany({
      where: {
        accountId: movement.accountId,
        OR: [
          { createdAt: { lt: movement.createdAt } },
          {
            createdAt: movement.createdAt,
            id: { lt: movement.id },
          },
        ],
      },
      select: { type: true, amount: true },
    });

    const openingAmount = Number(movement.account.openingAmount || 0);
    const priorNet = priorMovements.reduce((acc, m) => {
      const amt = Number(m.amount);
      return m.type === 'DEPOSIT' ? acc + amt : acc - amt;
    }, 0);

    const previousBalance = openingAmount + priorNet;
    const isDeposit = movement.type === 'DEPOSIT';
    const amountNum = Number(movement.amount);
    const newBalance = isDeposit ? previousBalance + amountNum : previousBalance - amountNum;

    const created = new Date(movement.createdAt);
    const year = created.getFullYear();
    const documentNumber = `VCH-${year}-${movement.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;

    return {
      id: movement.id,
      documentNumber,
      type: movement.type,
      amount: amountNum,
      previousBalance,
      newBalance,
      observations: movement.observations,
      createdAt: movement.createdAt,
      accountId: movement.accountId,
      accountNumber: movement.account.accountNumber,
      productName: movement.account.product?.name || 'Ahorros Ordinaria',
      agency: movement.account.agency || 'Matriz',
      clientId: movement.account.client.id,
      clientName: `${movement.account.client.lastName} ${movement.account.client.firstName}`,
      clientDni: movement.account.client.identificationNumber,
      cashierId: movement.user?.id,
      cashierName: movement.user ? `${movement.user.firstName} ${movement.user.lastName}` : 'Cajero de Ventanilla',
      cashRegisterId: movement.cashRegisterId,
    };
  }

  async exportVoucherPdf(movementId: string) {
    const voucher = await this.getVoucher(movementId);
    return this.exportService.generateTransactionVoucherPdf(voucher);
  }
}

