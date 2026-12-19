import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProductStatus, ProductType } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreateFinancialProductDto {
  @ApiProperty({ description: 'Código único del producto (ej. AH-BASICA)' })
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({ description: 'Nombre comercial del producto financiero' })
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ enum: ProductType, default: ProductType.SAVINGS })
  @IsEnum(ProductType)
  type: ProductType;

  @ApiPropertyOptional({ description: 'Tasa de interés anual (%)', default: 0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  @IsOptional()
  interestRate?: number;

  @ApiPropertyOptional({
    description: 'Periodicidad de cálculo (MENSUAL, ANUAL)',
    default: 'MENSUAL',
  })
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @IsOptional()
  interestPeriodicity?: string;

  @ApiPropertyOptional({
    description: 'Monto mínimo de depósito inicial (USD)',
    default: 0,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsOptional()
  minOpeningAmount?: number;

  @ApiPropertyOptional({
    description: 'Saldo mínimo obligatorio en cuenta (USD)',
    default: 0,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsOptional()
  minBalance?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  accountingAccount?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  accountingInterest?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  accountingCash?: string;

  @ApiPropertyOptional({ enum: ProductStatus, default: ProductStatus.ACTIVE })
  @IsEnum(ProductStatus)
  @IsOptional()
  status?: ProductStatus;
}
