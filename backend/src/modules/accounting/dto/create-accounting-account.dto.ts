import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { AccountingAccountType } from '@prisma/client';

export class CreateAccountingAccountDto {
  @IsString()
  @IsNotEmpty({ message: 'El código contable es obligatorio.' })
  @Matches(/^\d{1,12}$/, {
    message: 'El código contable debe contener solo dígitos (1 a 12).',
  })
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  code!: string;

  @IsString()
  @IsNotEmpty({ message: 'El nombre de la cuenta es obligatorio.' })
  @MaxLength(150)
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  name!: string;

  @IsEnum(AccountingAccountType)
  type!: AccountingAccountType;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(6)
  level?: number;

  @IsOptional()
  @IsUUID('4', { message: 'El identificador de la cuenta padre no es válido.' })
  parentId?: string;

  @IsOptional()
  @IsBoolean()
  isDetail?: boolean;

  @IsOptional()
  @IsBoolean()
  allowManual?: boolean;
}
