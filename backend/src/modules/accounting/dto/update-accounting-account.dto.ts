import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class UpdateAccountingAccountDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'El nombre de la cuenta no puede estar vacío.' })
  @MaxLength(150)
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  name?: string;

  @IsOptional()
  @IsBoolean()
  isDetail?: boolean;

  @IsOptional()
  @IsBoolean()
  allowManual?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
