import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma, ProductStatus, ProductType } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { CreateFinancialProductDto } from '../dto/create-financial-product.dto';
import { UpdateFinancialProductDto } from '../dto/update-financial-product.dto';

@Injectable()
export class FinancialProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.financialProduct.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async findActive() {
    return this.prisma.financialProduct.findMany({
      where: { status: ProductStatus.ACTIVE },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const product = await this.prisma.financialProduct.findUnique({
      where: { id },
      include: {
        _count: {
          select: { accounts: true },
        },
      },
    });

    if (!product) {
      throw new NotFoundException('Producto financiero no encontrado.');
    }

    return product;
  }

  async create(dto: CreateFinancialProductDto) {
    const existing = await this.prisma.financialProduct.findUnique({
      where: { code: dto.code },
    });

    if (existing) {
      throw new ConflictException(
        'Ya existe un producto financiero con este código.',
      );
    }

    return this.prisma.financialProduct.create({
      data: {
        code: dto.code,
        name: dto.name,
        type: dto.type || ProductType.SAVINGS,
        interestRate: new Prisma.Decimal(dto.interestRate ?? 0),
        interestPeriodicity: dto.interestPeriodicity || 'MENSUAL',
        minOpeningAmount: new Prisma.Decimal(dto.minOpeningAmount ?? 0),
        minBalance: new Prisma.Decimal(dto.minBalance ?? 0),
        accountingAccount: dto.accountingAccount,
        accountingInterest: dto.accountingInterest,
        accountingCash: dto.accountingCash,
        status: dto.status ?? ProductStatus.ACTIVE,
      },
    });
  }

  async update(id: string, dto: UpdateFinancialProductDto) {
    await this.findOne(id);

    return this.prisma.financialProduct.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.type !== undefined && { type: dto.type }),
        ...(dto.interestRate !== undefined && {
          interestRate: new Prisma.Decimal(dto.interestRate),
        }),
        ...(dto.interestPeriodicity !== undefined && {
          interestPeriodicity: dto.interestPeriodicity,
        }),
        ...(dto.minOpeningAmount !== undefined && {
          minOpeningAmount: new Prisma.Decimal(dto.minOpeningAmount),
        }),
        ...(dto.minBalance !== undefined && {
          minBalance: new Prisma.Decimal(dto.minBalance),
        }),
        ...(dto.accountingAccount !== undefined && {
          accountingAccount: dto.accountingAccount,
        }),
        ...(dto.accountingInterest !== undefined && {
          accountingInterest: dto.accountingInterest,
        }),
        ...(dto.accountingCash !== undefined && {
          accountingCash: dto.accountingCash,
        }),
        ...(dto.status !== undefined && { status: dto.status }),
      },
    });
  }
}
