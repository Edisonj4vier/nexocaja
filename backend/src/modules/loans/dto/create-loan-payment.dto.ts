import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LoanPaymentMethod } from '@prisma/client';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class CreateLoanPaymentDto {
  @ApiProperty({ description: 'Monto total a pagar (USD)', example: 250.5 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(1000000)
  amount: number;

  @ApiProperty({ enum: LoanPaymentMethod, default: LoanPaymentMethod.CASH })
  @IsEnum(LoanPaymentMethod)
  paymentMethod: LoanPaymentMethod;

  @ApiPropertyOptional({
    description:
      'ID de la cuenta de ahorros del socio (requerido si paymentMethod = ACCOUNT_DEBIT)',
  })
  @IsUUID()
  @IsOptional()
  accountId?: string;

  @ApiPropertyOptional({ description: 'Observaciones del cobro' })
  @IsString()
  @IsOptional()
  observations?: string;
}
