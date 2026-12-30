import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateBankCreditNoteDto {
  @ApiProperty({ description: 'ID de la cuenta contable bancaria/cooperativa (1103xxxx)' })
  @IsUUID()
  bankAccountId: string;

  @ApiProperty({ description: 'ID de la cuenta de ahorro/aportación del socio' })
  @IsUUID()
  accountId: string;

  @ApiProperty({ example: '5245225' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  documentNumber: string;

  @ApiProperty({ example: '2026-12-29' })
  @IsDateString()
  transactionDate: string;

  @ApiProperty({ example: 50.0 })
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiProperty({ example: 'DPN. 5245225' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  reason: string;
}
