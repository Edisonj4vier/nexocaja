import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RejectLoanDto {
  @ApiProperty({ description: 'Motivo del rechazo de la solicitud' })
  @IsString()
  @IsNotEmpty()
  reason: string;
}
