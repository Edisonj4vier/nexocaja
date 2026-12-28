import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import {
  AccountStatus,
  CashRegisterStatus,
  ClientStatus,
  MovementType,
  Prisma,
  ProductStatus,
  ProductType,
} from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { CreateAccountDto } from '../dto/create-account.dto';
import { QueryAccountDto } from '../dto/query-account.dto';
import { UpdateAccountStatusDto } from '../dto/update-account-status.dto';
import { UpdateBeneficiariesDto } from '../dto/update-beneficiaries.dto';
import { PassbookQueryDto } from '../dto/passbook-query.dto';
import { ExportService, ExportColumn } from '../../export/export.service';
import {
  startOfEcuadorDay,
  endOfEcuadorDay,
  formatEcuadorDateYMD,
} from '../../../common/utils/date.util';
import {
  validateAccountStatusTransition,
  validateBeneficiaries,
} from '../domain/account-status.rules';

const ZERO = new Prisma.Decimal(0);
const CAPITAL_SAVINGS_OPENING_AMOUNT = new Prisma.Decimal('10.00');
const CONTRIBUTION_OPENING_AMOUNT = new Prisma.Decimal('5.00');
const MAX_EXPORT_ROWS = 5000;

function withAvailableBalance<
  T extends { balance: Prisma.Decimal | number | string; blockedBalance?: Prisma.Decimal | number | string | null },
>(account: T): T & { availableBalance: string } {
  const balance = new Prisma.Decimal(account.balance ?? 0);
  const blocked = new Prisma.Decimal(account.blockedBalance ?? 0);
  const available = Prisma.Decimal.max(ZERO, balance.minus(blocked));
  return {
    ...account,
    availableBalance: available.toFixed(2),
  };
}

function formatAccountStatusLabel(status: string): string {
  switch (status) {
    case AccountStatus.ACTIVE:
      return 'Activa';
    case AccountStatus.BLOCKED:
      return 'Bloqueada';
    case AccountStatus.INACTIVE:
      return 'Inactiva';
    case AccountStatus.FROZEN:
      return 'Congelada';
    case AccountStatus.CLOSED:
      return 'Cerrada';
    default:
      return status;
  }
}

@Injectable()
export class AccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exportService: ExportService,
  ) {}

  private async generateUniqueAccountNumber(): Promise<string> {
    const datePrefix = formatEcuadorDateYMD().replaceAll('-', '');

    if (typeof this.prisma.$queryRaw === 'function') {
      try {
        const rows = await this.prisma.$queryRaw<
          Array<{ seq: bigint | number }>
        >`
          SELECT nextval('account_number_seq') AS seq
        `;
        if (rows?.[0]?.seq !== undefined) {
          return `${datePrefix}${String(Number(rows[0].seq)).padStart(2, '0')}`;
        }
      } catch {
        // Fallback when sequence is not yet initialized in local dev DB
      }
    }

    const count = await this.prisma.account.count();
    let seq = Math.max(20, count + 20);
    let accountNumber = `${datePrefix}${String(seq).padStart(2, '0')}`;
    let existing = await this.prisma.account.findUnique({
      where: { accountNumber },
    });

    while (existing) {
      seq++;
      accountNumber = `${datePrefix}${String(seq).padStart(2, '0')}`;
      existing = await this.prisma.account.findUnique({
        where: { accountNumber },
      });
    }

    return accountNumber;
  }

  private buildWhereClause(query: QueryAccountDto): Prisma.AccountWhereInput {
    const { status, accountNumber, clientId, search, startDate, endDate } =
      query || {};

    return {
      ...(status && { status }),
      ...(accountNumber && { accountNumber }),
      ...(clientId && { clientId }),
      ...(search && {
        OR: [
          { accountNumber: { contains: search, mode: 'insensitive' } },
          { client: { firstName: { contains: search, mode: 'insensitive' } } },
          { client: { lastName: { contains: search, mode: 'insensitive' } } },
          {
            client: {
              identificationNumber: { contains: search, mode: 'insensitive' },
            },
          },
          { client: { memberCode: { contains: search, mode: 'insensitive' } } },
        ],
      }),
      ...((startDate || endDate) && {
        createdAt: {
          ...(startDate && { gte: startOfEcuadorDay(startDate) }),
          ...(endDate && { lte: endOfEcuadorDay(endDate) }),
        },
      }),
    };
  }

  async create(dto: CreateAccountDto, actorUserId?: string) {
    const client = await this.prisma.client.findUnique({
      where: { id: dto.clientId },
    });

    if (!client) {
      throw new NotFoundException('Socio no encontrado.');
    }

    if (client.status !== ClientStatus.ACTIVE) {
      throw new BadRequestException(
        'Solo socios en estado ACTIVO pueden aperturar nuevas cuentas.',
      );
    }

    const product = await this.prisma.financialProduct.findUnique({
      where: { id: dto.productId },
    });

    if (!product) {
      throw new NotFoundException('Producto financiero no encontrado.');
    }

    if (product.status !== ProductStatus.ACTIVE) {
      throw new BadRequestException(
        'El producto financiero seleccionado se encuentra inactivo.',
      );
    }

    if (dto.beneficiaries && dto.beneficiaries.length > 0) {
      validateBeneficiaries(dto.beneficiaries);
    }

    const beneficiariesData =
      dto.beneficiaries && dto.beneficiaries.length > 0
        ? {
            create: dto.beneficiaries.map((b) => ({
              fullName: b.fullName,
              identificationNumber: b.identificationNumber,
              relationship: b.relationship,
              percentage: new Prisma.Decimal(b.percentage),
            })),
          }
        : undefined;

    const isCapitalSavings = product.code === 'AH-BASICA';
    if (isCapitalSavings) {
      const existingContribution = await this.prisma.account.findFirst({
        where: {
          clientId: dto.clientId,
          product: { type: ProductType.CONTRIBUTION },
        },
        select: { id: true },
      });

      if (!existingContribution) {
        if (!actorUserId) {
          throw new BadRequestException(
            'Debes iniciar sesión con una caja abierta para aperturar Ahorro Capital de Trabajo.',
          );
        }

        const openRegister = await this.prisma.cashRegister.findFirst({
          where: {
            userId: actorUserId,
            status: CashRegisterStatus.OPEN,
          },
          select: { id: true },
        });

        if (!openRegister) {
          throw new BadRequestException(
            'Debes tener una caja abierta para aperturar Ahorro Capital de Trabajo con el depósito de apertura ($10.00 ahorro + $5.00 certificado de aportación = $15.00).',
          );
        }

        const contributionProduct =
          (await this.prisma.financialProduct.findUnique({
            where: { code: 'APORTACIONES' },
          })) ??
          (await this.prisma.financialProduct.findFirst({
            where: {
              type: ProductType.CONTRIBUTION,
              status: ProductStatus.ACTIVE,
            },
          }));

        if (!contributionProduct) {
          throw new NotFoundException(
            'No se encontró el producto financiero Certificado de Aportación (APORTACIONES).',
          );
        }

        const savingsAccountNumber = await this.generateUniqueAccountNumber();
        const contributionAccountNumber =
          await this.generateUniqueAccountNumber();

        return this.prisma.$transaction(async (tx) => {
          const savingsAccount = await tx.account.create({
            data: {
              clientId: dto.clientId,
              productId: product.id,
              accountNumber: savingsAccountNumber,
              balance: CAPITAL_SAVINGS_OPENING_AMOUNT,
              blockedBalance: CAPITAL_SAVINGS_OPENING_AMOUNT,
              openingAmount: CAPITAL_SAVINGS_OPENING_AMOUNT,
              interestRate: new Prisma.Decimal(product.interestRate),
              agency: dto.agency || 'Matriz',
              status: AccountStatus.ACTIVE,
              createdById: actorUserId,
              updatedById: actorUserId,
              beneficiaries: beneficiariesData,
            },
            include: {
              client: true,
              product: true,
              beneficiaries: true,
            },
          });

          await tx.movement.create({
            data: {
              type: MovementType.DEPOSIT,
              amount: CAPITAL_SAVINGS_OPENING_AMOUNT,
              accountId: savingsAccount.id,
              cashRegisterId: openRegister.id,
              userId: actorUserId,
              observations: 'DEPÓSITO DE APERTURA',
            },
          });

          const contributionAccount = await tx.account.create({
            data: {
              clientId: dto.clientId,
              productId: contributionProduct.id,
              accountNumber: contributionAccountNumber,
              balance: CONTRIBUTION_OPENING_AMOUNT,
              blockedBalance: CONTRIBUTION_OPENING_AMOUNT,
              openingAmount: CONTRIBUTION_OPENING_AMOUNT,
              interestRate: new Prisma.Decimal(
                contributionProduct.interestRate,
              ),
              agency: dto.agency || 'Matriz',
              status: AccountStatus.ACTIVE,
              createdById: actorUserId,
              updatedById: actorUserId,
              beneficiaries: beneficiariesData,
            },
            include: {
              product: true,
              beneficiaries: true,
            },
          });

          await tx.movement.create({
            data: {
              type: MovementType.DEPOSIT,
              amount: CONTRIBUTION_OPENING_AMOUNT,
              accountId: contributionAccount.id,
              cashRegisterId: openRegister.id,
              userId: actorUserId,
              observations: 'DEPÓSITO DE APERTURA',
            },
          });

          await tx.client.update({
            where: { id: dto.clientId },
            data: {
              totalContributions: {
                increment: CONTRIBUTION_OPENING_AMOUNT,
              },
            },
          });

          return {
            ...withAvailableBalance(savingsAccount),
            companionAccount: withAvailableBalance(contributionAccount),
          };
        });
      }
    }

    const accountNumber = await this.generateUniqueAccountNumber();

    return this.prisma.account.create({
      data: {
        clientId: dto.clientId,
        productId: product.id,
        accountNumber,
        balance: ZERO,
        openingAmount: ZERO,
        interestRate: new Prisma.Decimal(product.interestRate),
        agency: dto.agency || 'Matriz',
        status: AccountStatus.ACTIVE,
        createdById: actorUserId,
        updatedById: actorUserId,
        beneficiaries: beneficiariesData,
      },
      include: {
        client: true,
        product: true,
        beneficiaries: true,
      },
    });
  }

  async findAll(query: QueryAccountDto) {
    const { page = 1, limit = 10 } = query;
    const skip = (page - 1) * limit;
    const where = this.buildWhereClause(query);

    const [total, data] = await Promise.all([
      this.prisma.account.count({ where }),
      this.prisma.account.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'asc' },
        include: {
          client: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              identificationNumber: true,
              memberCode: true,
              status: true,
            },
          },
          product: {
            select: {
              id: true,
              code: true,
              name: true,
              type: true,
              interestRate: true,
              minOpeningAmount: true,
              minBalance: true,
            },
          },
          _count: {
            select: { movements: true },
          },
        },
      }),
    ]);

    return {
      data: data.map((acc) => withAvailableBalance(acc)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const account = await this.prisma.account.findUnique({
      where: { id },
      include: {
        client: true,
        product: true,
        beneficiaries: true,
        movements: {
          orderBy: { createdAt: 'asc' },
          take: 50,
          include: {
            user: {
              select: { firstName: true, lastName: true },
            },
          },
        },
      },
    });

    if (!account) {
      throw new NotFoundException('Cuenta no encontrada.');
    }

    return withAvailableBalance(account);
  }

  async updateStatus(
    id: string,
    dto: UpdateAccountStatusDto,
    actorUserId?: string,
  ) {
    const account = await this.findOne(id);

    validateAccountStatusTransition(
      account.status,
      dto.status,
      account.balance,
      dto.reason,
    );

    const now = new Date();
    return this.prisma.account.update({
      where: { id },
      data: {
        status: dto.status,
        statusReason: dto.reason?.trim() || null,
        statusChangedAt: now,
        statusChangedBy: actorUserId ?? null,
        updatedById: actorUserId,
        ...(dto.status === AccountStatus.CLOSED && { closedAt: now }),
      },
      include: {
        product: true,
        client: true,
      },
    });
  }

  async updateBeneficiaries(
    id: string,
    dto: UpdateBeneficiariesDto,
    actorUserId?: string,
  ) {
    const account = await this.findOne(id);

    if (account.status === AccountStatus.CLOSED) {
      throw new BadRequestException(
        'No se pueden modificar los beneficiarios de una cuenta cerrada.',
      );
    }

    validateBeneficiaries(dto.beneficiaries);

    return this.prisma.$transaction(async (tx) => {
      await tx.beneficiary.deleteMany({ where: { accountId: id } });

      return tx.account.update({
        where: { id },
        data: {
          updatedById: actorUserId,
          beneficiaries:
            dto.beneficiaries.length > 0
              ? {
                  create: dto.beneficiaries.map((b) => ({
                    fullName: b.fullName,
                    identificationNumber: b.identificationNumber,
                    relationship: b.relationship,
                    percentage: new Prisma.Decimal(b.percentage),
                  })),
                }
              : undefined,
        },
        include: {
          beneficiaries: true,
          product: true,
          client: true,
        },
      });
    });
  }

  async export(query: QueryAccountDto, format: 'excel' | 'pdf') {
    const where = this.buildWhereClause(query);

    const accounts = await this.prisma.account.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      take: MAX_EXPORT_ROWS,
      include: {
        client: true,
        product: true,
      },
    });

    const columns: ExportColumn[] = [
      { header: 'N° CUENTA', key: 'accountNumber', width: 18, align: 'left' },
      { header: 'PRODUCTO', key: 'productName', width: 26, align: 'left' },
      {
        header: 'SOCIO / TITULAR',
        key: 'clientName',
        width: 32,
        align: 'left',
      },
      { header: 'IDENTIFICACIÓN', key: 'clientDni', width: 16, align: 'left' },
      { header: 'SALDO', key: 'balance', width: 14, align: 'right' },
      { header: 'ESTADO', key: 'status', width: 12, align: 'center' },
      { header: 'FECHA APERTURA', key: 'openedAt', width: 15, align: 'center' },
    ];

    const data = accounts.map((a) => ({
      accountNumber: a.accountNumber,
      productName: a.product?.name || 'Sin producto',
      clientName: `${a.client.lastName} ${a.client.firstName}`.toUpperCase(),
      clientDni: a.client.identificationNumber,
      balance: `$${new Prisma.Decimal(a.balance).toFixed(2)}`,
      status: formatAccountStatusLabel(a.status),
      openedAt: formatEcuadorDateYMD(a.openedAt),
    }));

    if (format === 'excel') {
      return this.exportService.generateExcel(
        columns,
        data,
        'Cuentas Financieras',
      );
    }
    return this.exportService.generatePdf(
      'Listado Oficial de Cuentas Financieras',
      columns,
      data,
    );
  }

  async getAccountStatement(
    accountId: string,
    startDate?: string,
    endDate?: string,
  ) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      include: {
        client: true,
        product: true,
      },
    });

    if (!account) {
      throw new NotFoundException('Cuenta no encontrada.');
    }

    const start = startDate ? startOfEcuadorDay(startDate) : null;
    const end = endDate ? endOfEcuadorDay(endDate) : null;

    if (start && end && start > end) {
      throw new BadRequestException(
        'La fecha de inicio no puede ser posterior a la fecha de fin.',
      );
    }

    const legacyOpeningAmount = new Prisma.Decimal(account.openingAmount || 0);
    const includeLegacyOpening = !start || start >= new Date(account.openedAt);
    let saldoAnteriorDec = includeLegacyOpening ? legacyOpeningAmount : ZERO;

    if (start) {
      const priorMovements = await this.prisma.movement.findMany({
        where: {
          accountId: account.id,
          createdAt: { lt: start },
        },
        select: {
          type: true,
          amount: true,
        },
      });

      const priorNet = priorMovements.reduce((acc, m) => {
        const amt = new Prisma.Decimal(m.amount);
        return m.type === 'DEPOSIT' ? acc.plus(amt) : acc.minus(amt);
      }, ZERO);

      saldoAnteriorDec = saldoAnteriorDec.plus(priorNet);
    }

    const movements = await this.prisma.movement.findMany({
      where: {
        accountId: account.id,
        ...((start || end) && {
          createdAt: {
            ...(start && { gte: start }),
            ...(end && { lte: end }),
          },
        }),
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: MAX_EXPORT_ROWS,
      include: {
        user: {
          select: { firstName: true, lastName: true },
        },
      },
    });

    let currentRunningBalanceDec = saldoAnteriorDec;
    let totalCreditosDec = ZERO;
    let totalDebitosDec = ZERO;

    const statementMovements = movements.map((m) => {
      const amountDec = new Prisma.Decimal(m.amount);
      const isDeposit = m.type === 'DEPOSIT';

      if (isDeposit) {
        currentRunningBalanceDec = currentRunningBalanceDec.plus(amountDec);
        totalCreditosDec = totalCreditosDec.plus(amountDec);
      } else {
        currentRunningBalanceDec = currentRunningBalanceDec.minus(amountDec);
        totalDebitosDec = totalDebitosDec.plus(amountDec);
      }

      const created = new Date(m.createdAt);
      const dateParts = new Intl.DateTimeFormat('es-EC', {
        timeZone: 'America/Guayaquil',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(created);
      const dateStr = dateParts.replace(/\//g, '-');

      const timeStr = new Intl.DateTimeFormat('es-EC', {
        timeZone: 'America/Guayaquil',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(created);

      const year = new Intl.DateTimeFormat('es-EC', {
        timeZone: 'America/Guayaquil',
        year: 'numeric',
      }).format(created);

      const docNumber = `VCH-${year}-${m.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
      const cashierName = m.user
        ? `${m.user.firstName} ${m.user.lastName}`
        : 'Cajero';
      const amountNum = amountDec.toDecimalPlaces(2).toNumber();

      return {
        id: m.id,
        date: dateStr,
        time: timeStr,
        createdAt: m.createdAt,
        type: m.type,
        transaction: isDeposit ? 'DEPÓSITO EN EFECTIVO' : 'RETIRO CON LIBRETA',
        detail:
          m.observations ||
          `${isDeposit ? 'Depósito en ventanilla' : 'Retiro en ventanilla'} (${cashierName})`,
        document: docNumber,
        debit: isDeposit ? 0 : amountNum,
        credit: isDeposit ? amountNum : 0,
        amount: amountNum,
        balance: currentRunningBalanceDec.toDecimalPlaces(2).toNumber(),
        cashierName,
      };
    });

    const formattedStartDate =
      startDate ||
      (movements.length > 0
        ? formatEcuadorDateYMD(new Date(movements[0].createdAt))
        : formatEcuadorDateYMD(new Date(account.openedAt)));
    const formattedEndDate = endDate || formatEcuadorDateYMD(new Date());

    const fallbackAddress = [account.client.city, account.client.province]
      .filter(Boolean)
      .join(', ');

    return {
      account: {
        id: account.id,
        accountNumber: account.accountNumber,
        productName: account.product?.name || 'Sin producto asignado',
        productType: account.product?.type || 'SAVINGS',
        agency: account.agency || 'Matriz',
        status: account.status,
        interestRate: new Prisma.Decimal(
          account.interestRate || account.product?.interestRate || 0,
        )
          .toDecimalPlaces(2)
          .toNumber(),
        openedAt: account.openedAt,
      },
      client: {
        id: account.client.id,
        fullName:
          `${account.client.lastName} ${account.client.firstName}`.toUpperCase(),
        firstName: account.client.firstName,
        lastName: account.client.lastName,
        identificationNumber: account.client.identificationNumber,
        phone:
          account.client.phone ||
          account.client.secondaryPhone ||
          'No registrado',
        address: account.client.address || fallbackAddress || 'No registrada',
        city: account.client.city,
        province: account.client.province,
        memberCode: account.client.memberCode || 'S/N',
      },
      period: {
        startDate: formattedStartDate,
        endDate: formattedEndDate,
      },
      conciliation: {
        saldoAnterior: saldoAnteriorDec.toDecimalPlaces(2).toNumber(),
        totalCreditos: totalCreditosDec.toDecimalPlaces(2).toNumber(),
        totalDebitos: totalDebitosDec.toDecimalPlaces(2).toNumber(),
        saldoActual: currentRunningBalanceDec.toDecimalPlaces(2).toNumber(),
        saldoPromedio: saldoAnteriorDec
          .plus(currentRunningBalanceDec)
          .div(2)
          .toDecimalPlaces(2)
          .toNumber(),
      },
      movements: statementMovements,
    };
  }

  async exportStatementPdf(
    accountId: string,
    startDate?: string,
    endDate?: string,
  ) {
    const statement = await this.getAccountStatement(
      accountId,
      startDate,
      endDate,
    );
    return this.exportService.generateCooperativeStatementPdf(statement);
  }

  private async generatePassbookNumber(): Promise<string> {
    if (typeof this.prisma.$queryRaw === 'function') {
      try {
        const rows = await this.prisma.$queryRaw<
          Array<{ seq: bigint | number }>
        >`
          SELECT nextval('passbook_number_seq') AS seq
        `;
        if (rows?.[0]?.seq !== undefined) {
          return String(Number(rows[0].seq)).padStart(8, '0');
        }
      } catch {
        // Fallback when sequence is not yet initialized in local dev DB
      }
    }

    const count = await this.prisma.account.count({
      where: { passbookNumber: { not: null } },
    });
    let seq = count + 1;
    let candidate = String(seq).padStart(8, '0');
    let existing = await this.prisma.account.findUnique({
      where: { passbookNumber: candidate },
    });
    while (existing) {
      seq++;
      candidate = String(seq).padStart(8, '0');
      existing = await this.prisma.account.findUnique({
        where: { passbookNumber: candidate },
      });
    }
    return candidate;
  }

  private getPassbookTransMeta(type: MovementType): {
    code: string;
    isCredit: boolean;
  } {
    switch (type) {
      case MovementType.DEPOSIT:
        return { code: 'DEP', isCredit: true };
      case MovementType.LOAN_DISBURSEMENT:
        return { code: 'DES', isCredit: true };
      case MovementType.LOAN_PAYMENT:
        return { code: 'CUO', isCredit: false };
      case MovementType.WITHDRAWAL:
      default:
        return { code: 'RET', isCredit: false };
    }
  }

  async issuePassbook(accountId: string) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
    });
    if (!account) {
      throw new NotFoundException('Cuenta no encontrada.');
    }
    if (account.passbookNumber) {
      return {
        id: account.id,
        accountNumber: account.accountNumber,
        passbookNumber: account.passbookNumber,
        passbookIssuedAt: account.passbookIssuedAt,
        alreadyIssued: true,
      };
    }

    const passbookNumber = await this.generatePassbookNumber();
    const updated = await this.prisma.account.update({
      where: { id: accountId },
      data: {
        passbookNumber,
        passbookIssuedAt: new Date(),
      },
      select: {
        id: true,
        accountNumber: true,
        passbookNumber: true,
        passbookIssuedAt: true,
      },
    });

    return { ...updated, alreadyIssued: false };
  }

  async getPassbook(accountId: string, query?: PassbookQueryDto) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      include: {
        client: true,
        product: true,
      },
    });
    if (!account) {
      throw new NotFoundException('Cuenta no encontrada.');
    }

    const movements = await this.prisma.movement.findMany({
      where: { accountId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    const PAGE_SIZE = 30;
    let runningBalance = ZERO;

    const allRows = movements.map((m, idx) => {
      const amountDec = new Prisma.Decimal(m.amount);
      const { code, isCredit } = this.getPassbookTransMeta(m.type);
      runningBalance = isCredit
        ? runningBalance.plus(amountDec)
        : runningBalance.minus(amountDec);

      const date = formatEcuadorDateYMD(new Date(m.createdAt));
      const sign = isCredit ? '+' : '-';
      const formattedValue = `${sign}${amountDec.toFixed(2)}`;
      const formattedBalance = runningBalance.toFixed(2);
      const reference = m.id.replaceAll('-', '').slice(-6).toUpperCase();

      return {
        lineNumber: (idx % PAGE_SIZE) + 1,
        globalIndex: idx + 1,
        date,
        value: formattedValue,
        balance: formattedBalance,
        transCode: code,
        reference,
        isCredit,
      };
    });

    const totalPages = Math.max(1, Math.ceil(allRows.length / PAGE_SIZE));
    const allPages = Array.from({ length: totalPages }, (_, pageIdx) => {
      const slice = allRows.slice(
        pageIdx * PAGE_SIZE,
        (pageIdx + 1) * PAGE_SIZE,
      );
      const paddedRows = Array.from({ length: PAGE_SIZE }, (_, rowIdx) => {
        const existing = slice[rowIdx];
        if (existing) return existing;
        return {
          lineNumber: rowIdx + 1,
          globalIndex: pageIdx * PAGE_SIZE + rowIdx + 1,
          date: '',
          value: '',
          balance: '',
          transCode: '',
          reference: '',
          isCredit: true,
        };
      });
      return {
        pageNumber: pageIdx + 1,
        rows: paddedRows,
      };
    });

    const filteredPages = query?.page
      ? allPages.filter((p) => p.pageNumber === query.page)
      : allPages;

    return {
      account: {
        id: account.id,
        accountNumber: account.accountNumber,
        productName: account.product?.name || 'Sin producto asignado',
        agency: account.agency || 'Matriz',
        status: account.status,
      },
      client: {
        id: account.client.id,
        fullName:
          `${account.client.lastName} ${account.client.firstName}`.toUpperCase(),
        identificationNumber: account.client.identificationNumber,
        memberCode: account.client.memberCode || 'S/N',
      },
      passbookNumber: account.passbookNumber,
      issuedAt: account.passbookIssuedAt,
      pageSize: PAGE_SIZE,
      totalMovements: allRows.length,
      totalPages,
      pages: filteredPages.length > 0 ? filteredPages : [allPages[0]],
    };
  }

  async exportPassbookPdf(accountId: string, query?: PassbookQueryDto) {
    const issued = await this.issuePassbook(accountId);
    const passbook = await this.getPassbook(accountId, query);

    return this.exportService.generatePassbookPdf({
      accountNumber: passbook.account.accountNumber,
      identificationNumber: passbook.client.identificationNumber,
      passbookNumber: issued.passbookNumber || '00000000',
      clientFullName: passbook.client.fullName,
      productName: passbook.account.productName,
      agency: passbook.account.agency,
      pages: passbook.pages,
    });
  }
}
