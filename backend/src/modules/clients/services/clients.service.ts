import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import {
  AccountStatus,
  ClientStatus,
  PersonType,
  Prisma,
  ProductType,
} from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { ExportService, ExportColumn } from '../../export/export.service';
import { CreateClientDto } from '../dto/create-client.dto';
import { UpdateClientDto } from '../dto/update-client.dto';
import { UpdateClientStatusDto } from '../dto/update-client-status.dto';
import { QueryClientDto } from '../dto/query-client.dto';
import {
  validateEcuadorianCedula,
  validateIdentification,
} from '../../../common/validators/ecuadorian-id.validator';
import {
  startOfEcuadorDay,
  endOfEcuadorDay,
} from '../../../common/utils/date.util';
import { validateClientStatusTransition } from '../domain/client-status.rules';

const ZERO = new Prisma.Decimal(0);
const MAX_EXPORT_ROWS = 5000;

function parseCalendarDate(value: string): Date {
  const trimmed = value.trim();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T12:00:00.000Z`)
    : new Date(trimmed);

  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException('La fecha proporcionada no es válida.');
  }
  return date;
}

function formatClientStatusLabel(status: string): string {
  switch (status) {
    case ClientStatus.ACTIVE:
      return 'Activo';
    case ClientStatus.INACTIVE:
      return 'Inactivo';
    case ClientStatus.BLOCKED:
      return 'Bloqueado';
    case ClientStatus.SUSPENDED:
      return 'Suspendido';
    default:
      return status;
  }
}

@Injectable()
export class ClientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exportService: ExportService,
  ) {}

  private async generateNextMemberCode(): Promise<string> {
    if (typeof this.prisma.$queryRaw === 'function') {
      try {
        const rows = await this.prisma.$queryRaw<
          Array<{ seq: bigint | number }>
        >`
          SELECT nextval('client_member_code_seq') AS seq
        `;
        if (rows?.[0]?.seq !== undefined) {
          return `SOC-${String(Number(rows[0].seq)).padStart(6, '0')}`;
        }
      } catch {
        // Fallback when sequence is not yet initialized in local dev DB
      }
    }

    const count = await this.prisma.client.count();
    let nextNum = count + 1;
    let code = `SOC-${String(nextNum).padStart(6, '0')}`;
    let exists = await this.prisma.client.findUnique({
      where: { memberCode: code },
    });

    while (exists) {
      nextNum++;
      code = `SOC-${String(nextNum).padStart(6, '0')}`;
      exists = await this.prisma.client.findUnique({
        where: { memberCode: code },
      });
    }

    return code;
  }

  private validateLegalRepresentativeId(legalRepId?: string | null): void {
    const clean = (legalRepId ?? '').trim();
    if (!clean) return;
    if (/^\d{10}$/.test(clean)) {
      const check = validateEcuadorianCedula(clean);
      if (!check.isValid) {
        throw new BadRequestException(
          `La cédula del representante legal no es válida: ${check.error}.`,
        );
      }
    } else if (!/^[a-zA-Z0-9]{5,20}$/.test(clean)) {
      throw new BadRequestException(
        'La identificación del representante legal tiene un formato inválido.',
      );
    }
  }

  private validateBirthDate(
    birthDateStr?: string | null,
  ): Date | null | undefined {
    if (birthDateStr === undefined) return undefined;
    if (birthDateStr === null) return null;
    const parsed = parseCalendarDate(birthDateStr);
    if (parsed > new Date()) {
      throw new BadRequestException(
        'La fecha de nacimiento o constitución no puede estar en el futuro.',
      );
    }
    return parsed;
  }

  private buildWhereClause(query: QueryClientDto): Prisma.ClientWhereInput {
    const {
      status,
      search,
      identificationNumber,
      memberCode,
      identificationFilter,
      name,
      startDate,
      endDate,
    } = query || {};

    const nameTokens = name?.trim().split(/\s+/).filter(Boolean);

    return {
      ...(status && { status }),
      ...(identificationNumber && { identificationNumber }),
      ...(memberCode?.trim() && {
        memberCode: { contains: memberCode.trim(), mode: 'insensitive' },
      }),
      ...(identificationFilter?.trim() && {
        identificationNumber: {
          contains: identificationFilter.trim(),
          mode: 'insensitive',
        },
      }),
      ...(nameTokens &&
        nameTokens.length > 0 && {
          AND: nameTokens.map((token) => ({
            OR: [
              { firstName: { contains: token, mode: 'insensitive' } },
              { lastName: { contains: token, mode: 'insensitive' } },
              { tradeName: { contains: token, mode: 'insensitive' } },
            ],
          })),
        }),
      ...(search && {
        OR: [
          { firstName: { contains: search, mode: 'insensitive' } },
          { lastName: { contains: search, mode: 'insensitive' } },
          { tradeName: { contains: search, mode: 'insensitive' } },
          { identificationNumber: { contains: search, mode: 'insensitive' } },
          { memberCode: { contains: search, mode: 'insensitive' } },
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

  async create(dto: CreateClientDto, actorUserId?: string) {
    const personType = dto.personType || PersonType.NATURAL;
    const cleanIdNumber = dto.identificationNumber.trim();

    const idValidation = validateIdentification(
      dto.identificationType,
      cleanIdNumber,
      personType,
    );
    if (!idValidation.isValid) {
      throw new BadRequestException(
        idValidation.error || 'Número de identificación no válido.',
      );
    }

    if (personType === PersonType.LEGAL) {
      this.validateLegalRepresentativeId(dto.legalRepresentativeId);
    }

    const birthDate = this.validateBirthDate(dto.birthDate) ?? null;

    const existingClient = await this.prisma.client.findUnique({
      where: { identificationNumber: cleanIdNumber },
    });

    if (existingClient) {
      throw new ConflictException(
        'Ya existe un socio con esta identificación.',
      );
    }

    const memberCode = await this.generateNextMemberCode();

    return this.prisma.client.create({
      data: {
        personType,
        memberCode,
        identificationType: dto.identificationType,
        identificationNumber: cleanIdNumber,
        firstName: dto.firstName,
        lastName: dto.lastName,
        tradeName: dto.tradeName ?? null,
        legalRepresentativeName: dto.legalRepresentativeName ?? null,
        legalRepresentativeId: dto.legalRepresentativeId ?? null,
        phone: dto.phone ?? null,
        secondaryPhone: dto.secondaryPhone ?? null,
        email: dto.email ?? null,
        address: dto.address ?? null,
        province: dto.province ?? null,
        city: dto.city ?? null,
        parish: dto.parish ?? null,
        addressReference: dto.addressReference ?? null,
        birthDate,
        gender: dto.gender ?? null,
        maritalStatus: dto.maritalStatus ?? null,
        nationality: dto.nationality || 'Ecuatoriana',
        occupation: dto.occupation ?? null,
        profession: dto.profession ?? null,
        employerCompany: dto.employerCompany ?? null,
        monthlyIncome:
          dto.monthlyIncome !== undefined && dto.monthlyIncome !== null
            ? new Prisma.Decimal(dto.monthlyIncome)
            : null,
        economicActivity: dto.economicActivity ?? null,
        workAddress: dto.workAddress ?? null,
        emergencyContactName: dto.emergencyContactName ?? null,
        emergencyContactRelationship: dto.emergencyContactRelationship ?? null,
        emergencyContactPhone: dto.emergencyContactPhone ?? null,
        memberType: dto.memberType || 'ACTIVO',
        affiliationDate: dto.affiliationDate
          ? parseCalendarDate(dto.affiliationDate)
          : new Date(),
        totalContributions: ZERO,
        agency: dto.agency || 'Matriz',
        status: ClientStatus.ACTIVE,
        createdById: actorUserId,
        updatedById: actorUserId,
      },
    });
  }

  async findAll(query: QueryClientDto) {
    const { page = 1, limit = 10 } = query;
    const skip = (page - 1) * limit;
    const where = this.buildWhereClause(query);

    const [total, data] = await Promise.all([
      this.prisma.client.count({ where }),
      this.prisma.client.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: { accounts: true },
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

  async findOne(id: string) {
    const client = await this.prisma.client.findUnique({
      where: { id },
      include: {
        accounts: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!client) {
      throw new NotFoundException('Socio no encontrado.');
    }

    return client;
  }

  async findOne360(id: string) {
    const client = await this.prisma.client.findUnique({
      where: { id },
      include: {
        accounts: {
          include: {
            product: true,
            beneficiaries: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!client) {
      throw new NotFoundException('Socio no encontrado.');
    }

    const accountIds = client.accounts.map((a) => a.id);
    const movements =
      accountIds.length > 0
        ? await this.prisma.movement.findMany({
            where: {
              accountId: { in: accountIds },
            },
            include: {
              account: {
                select: { accountNumber: true },
              },
            },
            orderBy: { createdAt: 'desc' },
            take: 20,
          })
        : [];

    let totalSavingsDec = ZERO;
    let totalContributionsDec = ZERO;
    let activeAccountsCount = 0;

    for (const account of client.accounts) {
      if (account.status === AccountStatus.ACTIVE) {
        activeAccountsCount += 1;
        const bal = new Prisma.Decimal(account.balance);
        if (account.product?.type === ProductType.CONTRIBUTION) {
          totalContributionsDec = totalContributionsDec.plus(bal);
        } else {
          totalSavingsDec = totalSavingsDec.plus(bal);
        }
      }
    }

    return {
      ...client,
      summary: {
        totalSavings: totalSavingsDec.toDecimalPlaces(2).toNumber(),
        totalContributions: totalContributionsDec.toDecimalPlaces(2).toNumber(),
        accountsCount: client.accounts.length,
        activeAccountsCount,
        recentMovementsCount: movements.length,
      },
      recentMovements: movements,
    };
  }

  async update(id: string, dto: UpdateClientDto, actorUserId?: string) {
    const current = await this.findOne(id);

    const nextPersonType = dto.personType ?? current.personType;
    const nextIdType = dto.identificationType ?? current.identificationType;
    const nextIdNumber = (
      dto.identificationNumber ?? current.identificationNumber
    ).trim();

    if (
      dto.identificationNumber !== undefined ||
      dto.identificationType !== undefined ||
      dto.personType !== undefined
    ) {
      const idValidation = validateIdentification(
        nextIdType,
        nextIdNumber,
        nextPersonType,
      );
      if (!idValidation.isValid) {
        throw new BadRequestException(
          idValidation.error || 'Número de identificación no válido.',
        );
      }

      if (nextIdNumber !== current.identificationNumber) {
        const existing = await this.prisma.client.findFirst({
          where: {
            identificationNumber: nextIdNumber,
            NOT: { id },
          },
        });

        if (existing) {
          throw new ConflictException(
            'Ya existe otro socio con esta identificación.',
          );
        }
      }
    }

    if (
      nextPersonType === PersonType.LEGAL &&
      dto.legalRepresentativeId !== undefined
    ) {
      this.validateLegalRepresentativeId(dto.legalRepresentativeId);
    }

    const birthDate = this.validateBirthDate(dto.birthDate);

    const updateData: Prisma.ClientUncheckedUpdateInput = {
      updatedById: actorUserId,
      ...(dto.personType !== undefined && { personType: dto.personType }),
      ...(dto.identificationType !== undefined && {
        identificationType: dto.identificationType,
      }),
      ...(dto.identificationNumber !== undefined && {
        identificationNumber: nextIdNumber,
      }),
      ...(dto.firstName !== undefined && { firstName: dto.firstName }),
      ...(dto.lastName !== undefined && { lastName: dto.lastName }),
      ...(dto.tradeName !== undefined && { tradeName: dto.tradeName }),
      ...(dto.legalRepresentativeName !== undefined && {
        legalRepresentativeName: dto.legalRepresentativeName,
      }),
      ...(dto.legalRepresentativeId !== undefined && {
        legalRepresentativeId: dto.legalRepresentativeId,
      }),
      ...(dto.phone !== undefined && { phone: dto.phone }),
      ...(dto.secondaryPhone !== undefined && {
        secondaryPhone: dto.secondaryPhone,
      }),
      ...(dto.email !== undefined && { email: dto.email }),
      ...(dto.address !== undefined && { address: dto.address }),
      ...(dto.province !== undefined && { province: dto.province }),
      ...(dto.city !== undefined && { city: dto.city }),
      ...(dto.parish !== undefined && { parish: dto.parish }),
      ...(dto.addressReference !== undefined && {
        addressReference: dto.addressReference,
      }),
      ...(birthDate !== undefined && { birthDate }),
      ...(dto.gender !== undefined && { gender: dto.gender }),
      ...(dto.maritalStatus !== undefined && {
        maritalStatus: dto.maritalStatus,
      }),
      ...(dto.nationality !== undefined && { nationality: dto.nationality }),
      ...(dto.occupation !== undefined && { occupation: dto.occupation }),
      ...(dto.profession !== undefined && { profession: dto.profession }),
      ...(dto.employerCompany !== undefined && {
        employerCompany: dto.employerCompany,
      }),
      ...(dto.monthlyIncome !== undefined && {
        monthlyIncome:
          dto.monthlyIncome === null
            ? null
            : new Prisma.Decimal(dto.monthlyIncome),
      }),
      ...(dto.economicActivity !== undefined && {
        economicActivity: dto.economicActivity,
      }),
      ...(dto.workAddress !== undefined && { workAddress: dto.workAddress }),
      ...(dto.emergencyContactName !== undefined && {
        emergencyContactName: dto.emergencyContactName,
      }),
      ...(dto.emergencyContactRelationship !== undefined && {
        emergencyContactRelationship: dto.emergencyContactRelationship,
      }),
      ...(dto.emergencyContactPhone !== undefined && {
        emergencyContactPhone: dto.emergencyContactPhone,
      }),
      ...(dto.memberType !== undefined && { memberType: dto.memberType }),
      ...(dto.agency !== undefined && { agency: dto.agency }),
    };

    return this.prisma.client.update({
      where: { id },
      data: updateData,
    });
  }

  async updateStatus(
    id: string,
    dto: UpdateClientStatusDto,
    actorUserId?: string,
  ) {
    const client = await this.findOne(id);

    validateClientStatusTransition(
      client.status,
      dto.status,
      client.accounts,
      dto.reason,
    );

    const now = new Date();
    return this.prisma.client.update({
      where: { id },
      data: {
        status: dto.status,
        statusReason: dto.reason?.trim() || null,
        statusChangedAt: now,
        statusChangedBy: actorUserId ?? null,
        updatedById: actorUserId,
      },
    });
  }

  async export(query: QueryClientDto, format: 'excel' | 'pdf') {
    const where = this.buildWhereClause(query);

    const clients = await this.prisma.client.findMany({
      where,
      orderBy: { lastName: 'asc' },
      take: MAX_EXPORT_ROWS,
    });

    const columns: ExportColumn[] = [
      { header: 'CÓDIGO', key: 'memberCode', width: 14, align: 'center' },
      {
        header: 'TIPO IDENT.',
        key: 'identificationType',
        width: 12,
        align: 'center',
      },
      {
        header: 'IDENTIFICACIÓN',
        key: 'identificationNumber',
        width: 16,
        align: 'left',
      },
      {
        header: 'APELLIDOS Y NOMBRES',
        key: 'fullName',
        width: 32,
        align: 'left',
      },
      { header: 'TELÉFONO', key: 'phone', width: 15, align: 'left' },
      { header: 'EMAIL', key: 'email', width: 25, align: 'left' },
      { header: 'ESTADO', key: 'status', width: 12, align: 'center' },
      {
        header: 'FECHA REGISTRO',
        key: 'createdAt',
        width: 16,
        align: 'center',
      },
    ];

    const data = clients.map((c) => ({
      memberCode: c.memberCode || 'N/A',
      identificationType: c.identificationType,
      identificationNumber: c.identificationNumber,
      fullName: `${c.lastName} ${c.firstName}`.toUpperCase(),
      phone: c.phone || 'N/A',
      email: c.email || 'N/A',
      status: formatClientStatusLabel(c.status),
      createdAt: c.createdAt.toLocaleDateString('es-EC', {
        timeZone: 'America/Guayaquil',
      }),
    }));

    if (format === 'excel') {
      return this.exportService.generateExcel(
        columns,
        data,
        'Socios Registrados',
      );
    }
    return this.exportService.generatePdf(
      'Listado Oficial de Socios Registrados',
      columns,
      data,
    );
  }
}
