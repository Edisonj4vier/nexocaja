import { PartialType, OmitType } from '@nestjs/swagger';
import { CreateFinancialProductDto } from './create-financial-product.dto';

export class UpdateFinancialProductDto extends PartialType(
  OmitType(CreateFinancialProductDto, ['code'] as const),
) {}
