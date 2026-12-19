import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class StatementQueryDto {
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
