import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AmortizationMethod, Prisma, ProductStatus } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { CreateLoanProductDto } from '../dto/create-loan-product.dto';
import { UpdateLoanProductDto } from '../dto/update-loan-product.dto';

@Injectable()
export class LoanProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.loanProduct.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async findActive() {
    return this.prisma.loanProduct.findMany({
      where: { status: ProductStatus.ACTIVE },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const product = await this.prisma.loanProduct.findUnique({
      where: { id },
      include: {
        _count: {
          select: { loans: true },
        },
      },
    });

    if (!product) {
      throw new NotFoundException('Producto de crédito no encontrado.');
    }

    return product;
  }

  async create(dto: CreateLoanProductDto) {
    if (dto.minAmount > dto.maxAmount) {
      throw new BadRequestException(
        'El monto mínimo no puede ser mayor al monto máximo.',
      );
    }
    if (dto.minTermMonths > dto.maxTermMonths) {
      throw new BadRequestException(
        'El plazo mínimo no puede ser mayor al plazo máximo.',
      );
    }

    const existing = await this.prisma.loanProduct.findUnique({
      where: { code: dto.code },
    });

    if (existing) {
      throw new ConflictException(
        'Ya existe un producto de crédito con este código.',
      );
    }

    return this.prisma.loanProduct.create({
      data: {
        code: dto.code,
        name: dto.name,
        description: dto.description,
        minAmount: new Prisma.Decimal(dto.minAmount),
        maxAmount: new Prisma.Decimal(dto.maxAmount),
        minTermMonths: dto.minTermMonths,
        maxTermMonths: dto.maxTermMonths,
        interestRate: new Prisma.Decimal(dto.interestRate),
        lateFeeRate: new Prisma.Decimal(dto.lateFeeRate ?? 0),
        graceDays: dto.graceDays ?? 0,
        defaultAmortizationMethod:
          dto.defaultAmortizationMethod ?? AmortizationMethod.FRENCH,
        minContributionRatio: new Prisma.Decimal(dto.minContributionRatio ?? 0),
        status: dto.status ?? ProductStatus.ACTIVE,
      },
    });
  }

  async update(id: string, dto: UpdateLoanProductDto) {
    const current = await this.findOne(id);

    const nextMinAmount = dto.minAmount ?? Number(current.minAmount);
    const nextMaxAmount = dto.maxAmount ?? Number(current.maxAmount);
    if (nextMinAmount > nextMaxAmount) {
      throw new BadRequestException(
        'El monto mínimo no puede ser mayor al monto máximo.',
      );
    }

    const nextMinTerm = dto.minTermMonths ?? current.minTermMonths;
    const nextMaxTerm = dto.maxTermMonths ?? current.maxTermMonths;
    if (nextMinTerm > nextMaxTerm) {
      throw new BadRequestException(
        'El plazo mínimo no puede ser mayor al plazo máximo.',
      );
    }

    return this.prisma.loanProduct.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.minAmount !== undefined && {
          minAmount: new Prisma.Decimal(dto.minAmount),
        }),
        ...(dto.maxAmount !== undefined && {
          maxAmount: new Prisma.Decimal(dto.maxAmount),
        }),
        ...(dto.minTermMonths !== undefined && {
          minTermMonths: dto.minTermMonths,
        }),
        ...(dto.maxTermMonths !== undefined && {
          maxTermMonths: dto.maxTermMonths,
        }),
        ...(dto.interestRate !== undefined && {
          interestRate: new Prisma.Decimal(dto.interestRate),
        }),
        ...(dto.lateFeeRate !== undefined && {
          lateFeeRate: new Prisma.Decimal(dto.lateFeeRate),
        }),
        ...(dto.graceDays !== undefined && { graceDays: dto.graceDays }),
        ...(dto.defaultAmortizationMethod !== undefined && {
          defaultAmortizationMethod: dto.defaultAmortizationMethod,
        }),
        ...(dto.minContributionRatio !== undefined && {
          minContributionRatio: new Prisma.Decimal(dto.minContributionRatio),
        }),
        ...(dto.status !== undefined && { status: dto.status }),
      },
    });
  }
}
