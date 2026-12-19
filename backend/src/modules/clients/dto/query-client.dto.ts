import { ApiPropertyOptional } from '@nestjs/swagger';
import { ClientStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class QueryClientDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;

  @ApiPropertyOptional({ enum: ClientStatus })
  @IsEnum(ClientStatus)
  @IsOptional()
  status?: ClientStatus;

  @ApiPropertyOptional({
    description: 'Buscar por nombre, apellido, cédula o código',
  })
  @IsString()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({
    description: 'Filtrar por número de identificación exacto',
  })
  @IsString()
  @IsOptional()
  identificationNumber?: string;

  @ApiPropertyOptional({
    description: 'Filtro parcial por código de socio',
  })
  @IsString()
  @IsOptional()
  memberCode?: string;

  @ApiPropertyOptional({
    description: 'Filtro parcial por número de identificación',
  })
  @IsString()
  @IsOptional()
  identificationFilter?: string;

  @ApiPropertyOptional({
    description: 'Filtro parcial por nombre, apellido o razón social',
  })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ description: 'Fecha inicio (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(ISO_DATE_REGEX, {
    message: 'startDate debe tener formato YYYY-MM-DD',
  })
  startDate?: string;

  @ApiPropertyOptional({ description: 'Fecha fin (YYYY-MM-DD)' })
  @IsOptional()
  @Matches(ISO_DATE_REGEX, { message: 'endDate debe tener formato YYYY-MM-DD' })
  endDate?: string;
}
