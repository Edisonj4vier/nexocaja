import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AmortizationMethod, LoanFrequency } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateLoanGuarantorDto {
  @ApiPropertyOptional({
    description: 'ID del socio si el garante ya es socio',
  })
  @IsUUID()
  @IsOptional()
  clientId?: string;

  @ApiProperty({ description: 'Nombre completo del garante' })
  @IsString()
  @IsNotEmpty()
  fullName: string;

  @ApiProperty({ description: 'Cédula / RUC del garante' })
  @IsString()
  @IsNotEmpty()
  identificationNumber: string;

  @ApiPropertyOptional({ description: 'Teléfono del garante' })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiProperty({ description: 'Parentesco o relación con el socio' })
  @IsString()
  @IsNotEmpty()
  relationship: string;

  @ApiPropertyOptional({ description: 'Ingreso mensual declarado (USD)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsOptional()
  monthlyIncome?: number;
}

export class CreateLoanDto {
  @ApiProperty({ description: 'ID del socio solicitante' })
  @IsUUID()
  clientId: string;

  @ApiProperty({ description: 'ID del producto de crédito' })
  @IsUUID()
  productId: string;

  @ApiPropertyOptional({
    description: 'ID de la cuenta de ahorros para acreditación del desembolso',
  })
  @IsUUID()
  @IsOptional()
  disbursementAccountId?: string;

  @ApiProperty({ description: 'Monto solicitado (USD)', example: 3000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(1000000)
  principalAmount: number;

  @ApiProperty({ description: 'Número de cuotas', example: 12 })
  @IsInt()
  @Min(1)
  @Max(360)
  termCount: number;

  @ApiPropertyOptional({
    description: 'Tasa de interés anual (%) — si se omite usa la del producto',
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  @IsOptional()
  interestRate?: number;

  @ApiPropertyOptional({ enum: AmortizationMethod })
  @IsEnum(AmortizationMethod)
  @IsOptional()
  amortizationMethod?: AmortizationMethod;

  @ApiPropertyOptional({ enum: LoanFrequency, default: LoanFrequency.MONTHLY })
  @IsEnum(LoanFrequency)
  @IsOptional()
  frequency?: LoanFrequency;

  @ApiPropertyOptional({
    description: 'Fecha estimada de primer pago (YYYY-MM-DD)',
  })
  @IsDateString()
  @IsOptional()
  firstPaymentDate?: string;

  @ApiPropertyOptional({ description: 'Destino o propósito del crédito' })
  @IsString()
  @IsOptional()
  purpose?: string;

  @ApiPropertyOptional({ description: 'Observaciones adicionales' })
  @IsString()
  @IsOptional()
  observations?: string;

  @ApiPropertyOptional({ type: [CreateLoanGuarantorDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateLoanGuarantorDto)
  @IsOptional()
  guarantors?: CreateLoanGuarantorDto[];
}
