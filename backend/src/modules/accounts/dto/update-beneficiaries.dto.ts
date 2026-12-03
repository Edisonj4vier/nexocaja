import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, ValidateNested } from 'class-validator';
import { CreateBeneficiaryDto } from './create-account.dto';

export class UpdateBeneficiariesDto {
  @ApiProperty({ type: [CreateBeneficiaryDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateBeneficiaryDto)
  beneficiaries: CreateBeneficiaryDto[];
}
