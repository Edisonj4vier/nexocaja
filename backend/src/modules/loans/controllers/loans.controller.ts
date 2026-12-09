import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { SimulateLoanDto } from '../dto/simulate-loan.dto';
import { LoansService } from '../services/loans.service';

@ApiTags('Loans')
@ApiBearerAuth()
@Controller('loans')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LoansController {
  constructor(private readonly loansService: LoansService) {}

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Post('simulate')
  @HttpCode(HttpStatus.OK)
  async simulate(@Body() dto: SimulateLoanDto) {
    return this.loansService.simulate(dto);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Post('simulate/export')
  async exportSimulation(
    @Body() dto: SimulateLoanDto,
    @Query('format') format: 'pdf' | 'xlsx' = 'pdf',
    @Res() res: Response,
  ) {
    const safeFormat = format === 'xlsx' ? 'xlsx' : 'pdf';
    return this.loansService.exportSimulation(dto, safeFormat, res);
  }
}
