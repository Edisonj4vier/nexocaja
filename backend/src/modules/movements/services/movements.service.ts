import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import {
  AccountStatus,
  ClientStatus,
  Prisma,
  ProductType,
} from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { ExportService, ExportColumn } from '../../export/export.service';
import { CreateMovementDto } from '../dto/create-movement.dto';
import { QueryMovementDto } from '../dto/query-movement.dto';
import {
  startOfEcuadorDay,
  endOfEcuadorDay,
} from '../../../common/utils/date.util';

const ZERO = new Prisma.Decimal(0);

function getEcuadorYear(date: Date): string {
  return new Intl.DateTimeFormat('es-EC', {
    timeZone: 'America/Guayaquil',
    year: 'numeric',
  }).format(date);
}

function getAccountInactiveMessage(status: AccountStatus): string {
  switch (status) {
    case AccountStatus.BLOCKED:
      return 'La cuenta se encuentra bloqueada.';
    case AccountStatus.CLOSED:
      return 'La cuenta está cerrada y no admite movimientos.';
    case AccountStatus.FROZEN:
      return 'La cuenta se encuentra congelada y no admite movimientos.';
    default:
      return 'La cuenta está inactiva.';
  }
}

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

  private async lockAndValidateAccount(
    tx: Prisma.TransactionClient,
    accountId: string,
  ) {
    await tx.$executeRaw`SELECT id FROM "accounts" WHERE id = ${accountId} FOR UPDATE`;

    const account = await tx.account.findUnique({
      where: { id: accountId },
      include: {
        client: true,
        product: true,
        _count: { select: { movements: true } },
      },
    });

    if (!account) {
      throw new NotFoundException('Cuenta no encontrada.');
    }

    if (account.status !== AccountStatus.ACTIVE) {
      throw new BadRequestException(getAccountInactiveMessage(account.status));
    }

    if (account.client.status !== ClientStatus.ACTIVE) {
      throw new BadRequestException(
        'El socio titular no se encuentra activo para realizar transacciones.',
      );
    }

    return account;
  }

  async deposit(userId: string, dto: CreateMovementDto) {
    const cashRegister = await this.getActiveRegister(userId);
    const amountDecimal = new Prisma.Decimal(dto.amount);

    const movement = await this.prisma.$transaction(async (tx) => {
      const account = await this.lockAndValidateAccount(tx, dto.accountId);
      const currentBalance = new Prisma.Decimal(account.balance);
      const minOpeningAmount = new Prisma.Decimal(
        account.product.minOpeningAmount,
      );

      const isFirstDeposit =
        account._count.movements === 0 && currentBalance.equals(ZERO);
      if (
        isFirstDeposit &&
        minOpeningAmount.gt(ZERO) &&
        amountDecimal.lt(minOpeningAmount)
      ) {
        throw new BadRequestException(
          `El primer depósito para ${account.product.name} debe ser de al menos $${minOpeningAmount.toFixed(2)}.`,
        );
      }

      const created = await tx.movement.create({
        data: {
          type: 'DEPOSIT',
          amount: amountDecimal,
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
            increment: amountDecimal,
          },
          ...(account.product.type === ProductType.CONTRIBUTION && {
            blockedBalance: {
              increment: amountDecimal,
            },
          }),
        },
      });

      if (account.product.type === ProductType.CONTRIBUTION) {
        await tx.client.update({
          where: { id: account.clientId },
          data: {
            totalContributions: {
              increment: amountDecimal,
            },
          },
        });
      }

      return created;
    });

    return this.getVoucher(movement.id);
  }

  async withdrawal(userId: string, dto: CreateMovementDto) {
    const cashRegister = await this.getActiveRegister(userId);
    const amountDecimal = new Prisma.Decimal(dto.amount);

    const movement = await this.prisma.$transaction(async (tx) => {
      const account = await this.lockAndValidateAccount(tx, dto.accountId);

      if (account.product.type === ProductType.CONTRIBUTION) {
        throw new BadRequestException(
          'Las cuentas de aportaciones (capital social) no admiten retiros libres en ventanilla.',
        );
      }

      if (account.product.type === ProductType.TERM_DEPOSIT) {
        throw new BadRequestException(
          'Los depósitos a plazo fijo no admiten retiros anticipados en ventanilla.',
        );
      }

      const currentBalance = new Prisma.Decimal(account.balance);
      const blockedBalance = new Prisma.Decimal(
        (account as { blockedBalance?: Prisma.Decimal | number | string | null })
          .blockedBalance ?? 0,
      );
      const minBalance = new Prisma.Decimal(account.product.minBalance);
      const openingAmount = new Prisma.Decimal(account.openingAmount ?? 0);
      const isCapitalSavings = account.product.code === 'AH-BASICA';
      const effectiveBlocked = isCapitalSavings
        ? Prisma.Decimal.max(blockedBalance, minBalance, openingAmount)
        : Prisma.Decimal.max(blockedBalance, minBalance);
      const availableBalance = Prisma.Decimal.max(
        ZERO,
        currentBalance.minus(effectiveBlocked),
      );

      if (currentBalance.lt(amountDecimal)) {
        throw new BadRequestException(
          'Saldo insuficiente en la cuenta para realizar el retiro.',
        );
      }

      if (amountDecimal.gt(availableBalance)) {
        const reason = isCapitalSavings
          ? `Saldo disponible insuficiente. Saldo contable: $${currentBalance.toFixed(2)}, bloqueado por apertura: $${effectiveBlocked.toFixed(2)}, disponible para retiro: $${availableBalance.toFixed(2)}.`
          : `Saldo disponible insuficiente. Saldo contable: $${currentBalance.toFixed(2)}, bloqueado/mínimo: $${effectiveBlocked.toFixed(2)}, disponible para retiro: $${availableBalance.toFixed(2)}.`;
        throw new BadRequestException(reason);
      }

      const created = await tx.movement.create({
        data: {
          type: 'WITHDRAWAL',
          amount: amountDecimal,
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
            decrement: amountDecimal,
          },
        },
      });

      return created;
    });

    return this.getVoucher(movement.id);
  }

  async findAll(query: QueryMovementDto) {
    const {
      page = 1,
      limit = 10,
      type,
      accountId,
      search,
      startDate,
      endDate,
    } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.MovementWhereInput = {
      ...(type && { type }),
      ...(accountId && { accountId }),
      ...(search && {
        OR: [
          {
            account: {
              accountNumber: { contains: search, mode: 'insensitive' },
            },
          },
          {
            account: {
              client: { firstName: { contains: search, mode: 'insensitive' } },
            },
          },
          {
            account: {
              client: { lastName: { contains: search, mode: 'insensitive' } },
            },
          },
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
        orderBy: { createdAt: 'asc' },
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
          {
            account: {
              accountNumber: { contains: search, mode: 'insensitive' },
            },
          },
          {
            account: {
              client: { firstName: { contains: search, mode: 'insensitive' } },
            },
          },
          {
            account: {
              client: { lastName: { contains: search, mode: 'insensitive' } },
            },
          },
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
      orderBy: { createdAt: 'asc' },
      take: 5000,
      include: {
        user: true,
        account: {
          include: { client: true },
        },
      },
    });

    const data = movements.map((m) => ({
      date: m.createdAt.toLocaleString('es-EC', {
        timeZone: 'America/Guayaquil',
      }),
      type: m.type === 'DEPOSIT' ? 'Depósito' : 'Retiro',
      accountNumber: m.account.accountNumber,
      client: `${m.account.client.lastName} ${m.account.client.firstName}`,
      amount: `$${new Prisma.Decimal(m.amount).toFixed(2)}`,
      user: `${m.user.lastName} ${m.user.firstName}`,
    }));

    const columns: ExportColumn[] = [
      { header: 'Fecha', key: 'date', width: 18, align: 'center' },
      { header: 'Tipo', key: 'type', width: 14, align: 'center' },
      {
        header: 'N° de Cuenta',
        key: 'accountNumber',
        width: 18,
        align: 'left',
      },
      { header: 'Cliente', key: 'client', width: 30, align: 'left' },
      { header: 'Monto ($)', key: 'amount', width: 14, align: 'right' },
      { header: 'Cajero', key: 'user', width: 22, align: 'left' },
    ];

    if (format === 'excel') {
      return this.exportService.generateExcel(
        columns,
        data,
        'Movimientos de Caja',
      );
    } else {
      return this.exportService.generatePdf(
        'Reporte de Movimientos',
        columns,
        data,
      );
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

    const openingAmount = new Prisma.Decimal(
      movement.account.openingAmount || 0,
    );
    const priorNet = priorMovements.reduce((acc, m) => {
      const amt = new Prisma.Decimal(m.amount);
      return m.type === 'DEPOSIT' ? acc.plus(amt) : acc.minus(amt);
    }, ZERO);

    const previousBalanceDec = openingAmount.plus(priorNet);
    const isDeposit = movement.type === 'DEPOSIT';
    const amountDec = new Prisma.Decimal(movement.amount);
    const newBalanceDec = isDeposit
      ? previousBalanceDec.plus(amountDec)
      : previousBalanceDec.minus(amountDec);

    const year = getEcuadorYear(new Date(movement.createdAt));
    const documentNumber = `VCH-${year}-${movement.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;

    return {
      id: movement.id,
      documentNumber,
      type: movement.type,
      amount: amountDec.toDecimalPlaces(2).toNumber(),
      previousBalance: previousBalanceDec.toDecimalPlaces(2).toNumber(),
      newBalance: newBalanceDec.toDecimalPlaces(2).toNumber(),
      observations: movement.observations,
      createdAt: movement.createdAt,
      accountId: movement.accountId,
      accountNumber: movement.account.accountNumber,
      productName: movement.account.product?.name || 'Sin producto asignado',
      agency: movement.account.agency || 'Matriz',
      clientId: movement.account.client.id,
      clientName: `${movement.account.client.lastName} ${movement.account.client.firstName}`,
      clientDni: movement.account.client.identificationNumber,
      cashierId: movement.user?.id,
      cashierName: movement.user
        ? `${movement.user.firstName} ${movement.user.lastName}`
        : 'Cajero de Ventanilla',
      cashRegisterId: movement.cashRegisterId,
    };
  }

  async exportVoucherPdf(movementId: string) {
    const voucher = await this.getVoucher(movementId);
    return this.exportService.generateTransactionVoucherPdf(voucher);
  }
}
