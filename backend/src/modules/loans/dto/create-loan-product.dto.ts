import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AmortizationMethod, ProductStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreateLoanProductDto {
  @ApiProperty({ description: 'Código único del producto (ej. MICRO-01)' })
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({ description: 'Nombre del producto de crédito' })
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ description: 'Descripción del producto' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ description: 'Monto mínimo (USD)', example: 100 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  minAmount: number;

  @ApiProperty({ description: 'Monto máximo (USD)', example: 10000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  maxAmount: number;

  @ApiProperty({ description: 'Plazo mínimo en meses', example: 3 })
  @IsInt()
  @Min(1)
  minTermMonths: number;

  @ApiProperty({ description: 'Plazo máximo en meses', example: 36 })
  @IsInt()
  @Min(1)
  maxTermMonths: number;

  @ApiProperty({
    description: 'Tasa de interés nominal anual (%)',
    example: 16.5,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  interestRate: number;

  @ApiPropertyOptional({
    description: 'Tasa de interés de mora anual (%)',
    default: 0,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  @IsOptional()
  lateFeeRate?: number;

  @ApiPropertyOptional({
    description: 'Días de gracia antes de aplicar mora',
    default: 0,
  })
  @IsInt()
  @Min(0)
  @Max(90)
  @IsOptional()
  graceDays?: number;

  @ApiPropertyOptional({
    enum: AmortizationMethod,
    default: AmortizationMethod.FRENCH,
  })
  @IsEnum(AmortizationMethod)
  @IsOptional()
  defaultAmortizationMethod?: AmortizationMethod;

  @ApiPropertyOptional({
    description: 'Porcentaje mínimo en aportaciones (%)',
    default: 0,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  @IsOptional()
  minContributionRatio?: number;

  @ApiPropertyOptional({ enum: ProductStatus, default: ProductStatus.ACTIVE })
  @IsEnum(ProductStatus)
  @IsOptional()
  status?: ProductStatus;
}
