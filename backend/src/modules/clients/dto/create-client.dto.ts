import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateIf,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { IdentificationType, PersonType } from '@prisma/client';

function normalizeIdentificationType(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const upper = value.trim().toUpperCase();
  if (upper === 'CÉDULA' || upper === 'CEDULA' || upper === 'CI') {
    return IdentificationType.CEDULA;
  }
  if (upper === 'RUC') {
    return IdentificationType.RUC;
  }
  if (upper === 'PASAPORTE') {
    return IdentificationType.PASAPORTE;
  }
  return upper;
}

function nullableUpperString(value: unknown): unknown {
  if (value === null) return null;
  if (value === undefined) return undefined;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed.toUpperCase();
  }
  return value;
}

function nullableTrimmedString(value: unknown): unknown {
  if (value === null) return null;
  if (value === undefined) return undefined;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
  return value;
}

function nullableEmail(value: unknown): unknown {
  if (value === null) return null;
  if (value === undefined) return undefined;
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase();
    return trimmed === '' ? null : trimmed;
  }
  return value;
}

export class CreateClientDto {
  @ApiPropertyOptional({ enum: PersonType, default: PersonType.NATURAL })
  @IsEnum(PersonType)
  @IsOptional()
  personType?: PersonType;

  @ApiProperty({
    enum: IdentificationType,
    description: 'Tipo de identificación (CEDULA, RUC, PASAPORTE)',
  })
  @Transform(({ value }: { value: unknown }): unknown =>
    normalizeIdentificationType(value),
  )
  @IsEnum(IdentificationType, {
    message: 'El tipo de identificación debe ser CEDULA, RUC o PASAPORTE.',
  })
  @IsNotEmpty()
  identificationType: IdentificationType;

  @ApiProperty({ description: 'Número de identificación único' })
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  identificationNumber: string;

  @ApiProperty()
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @IsNotEmpty()
  firstName: string;

  @ApiProperty()
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @IsNotEmpty()
  lastName: string;

  @ApiPropertyOptional({ description: 'Nombre comercial (Persona Jurídica)' })
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableUpperString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  tradeName?: string | null;

  @ApiPropertyOptional({
    description: 'Nombre completo del representante legal (Persona Jurídica)',
  })
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableUpperString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  legalRepresentativeName?: string | null;

  @ApiPropertyOptional({
    description: 'Identificación del representante legal (Persona Jurídica)',
  })
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableTrimmedString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  legalRepresentativeId?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableTrimmedString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  phone?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableTrimmedString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  secondaryPhone?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown => nullableEmail(value))
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsEmail({}, { message: 'El correo electrónico no es válido.' })
  email?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableUpperString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  address?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableTrimmedString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  province?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableTrimmedString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  city?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableTrimmedString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  parish?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableUpperString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  addressReference?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    value === '' ? null : value,
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsDateString(
    {},
    { message: 'La fecha de nacimiento debe tener formato válido.' },
  )
  birthDate?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableTrimmedString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  gender?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableTrimmedString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  maritalStatus?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableTrimmedString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  nationality?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableUpperString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  occupation?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableUpperString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  profession?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableUpperString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  employerCompany?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown => {
    if (value === '' || value === null) return null;
    if (value === undefined) return undefined;
    return Number(value);
  })
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'El ingreso mensual no puede ser negativo.' })
  monthlyIncome?: number | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableUpperString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  economicActivity?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableUpperString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  workAddress?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableUpperString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  emergencyContactName?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableUpperString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  emergencyContactRelationship?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableTrimmedString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  emergencyContactPhone?: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableTrimmedString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  memberType?: string;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    value === '' ? undefined : value,
  )
  @IsDateString()
  @IsOptional()
  affiliationDate?: string;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }): unknown =>
    nullableTrimmedString(value),
  )
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  agency?: string | null;
}
