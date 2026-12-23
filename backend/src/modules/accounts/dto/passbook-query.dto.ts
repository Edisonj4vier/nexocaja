import { IsInt, IsOptional, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class PassbookQueryDto {
  @ApiPropertyOptional({
    description:
      'Número de página de la libreta (30 líneas por página). Si se omite, devuelve todas las páginas.',
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}
