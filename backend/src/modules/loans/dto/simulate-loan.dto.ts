import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AmortizationMethod, LoanFrequency } from '@prisma/client';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class SimulateLoanDto {
  @ApiPropertyOptional({
    description:
      'ID del socio/cliente (opcional para incluirlo en la simulación/PDF)',
  })
  @IsUUID()
  @IsOptional()
  clientId?: string;

  @ApiPropertyOptional({
    description: 'ID del producto de crédito (opcional para precargar/validar)',
  })
  @IsUUID()
  @IsOptional()
  productId?: string;

  @ApiProperty({ description: 'Monto del préstamo (capital)', example: 5000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(1000000)
  principalAmount: number;

  @ApiProperty({ description: 'Número de cuotas', example: 12 })
  @IsInt()
  @Min(1)
  @Max(360)
  termCount: number;

  @ApiProperty({
    description: 'Tasa de interés nominal anual (%)',
    example: 15.5,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  interestRate: number;

  @ApiPropertyOptional({
    enum: AmortizationMethod,
    default: AmortizationMethod.FRENCH,
  })
  @IsEnum(AmortizationMethod)
  @IsOptional()
  amortizationMethod?: AmortizationMethod;

  @ApiPropertyOptional({ enum: LoanFrequency, default: LoanFrequency.MONTHLY })
  @IsEnum(LoanFrequency)
  @IsOptional()
  frequency?: LoanFrequency;

  @ApiPropertyOptional({ description: 'Fecha de primer pago (YYYY-MM-DD)' })
  @IsDateString()
  @IsOptional()
  firstPaymentDate?: string;

  @ApiPropertyOptional({
    description: 'Incluir comparativa Francés vs Alemán',
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  includeComparison?: boolean;
}
