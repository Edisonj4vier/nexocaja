import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';

export class DisburseLoanDto {
  @ApiPropertyOptional({
    description:
      'Cuenta de ahorros a acreditar (si no se definió en la solicitud o se desea cambiar)',
  })
  @IsUUID()
  @IsOptional()
  disbursementAccountId?: string;

  @ApiPropertyOptional({
    description:
      'Fecha de primer pago (YYYY-MM-DD). Por defecto 1 periodo desde el desembolso.',
  })
  @IsDateString()
  @IsOptional()
  firstPaymentDate?: string;

  @ApiPropertyOptional({ description: 'Observaciones del desembolso' })
  @IsString()
  @IsOptional()
  observations?: string;
}
