import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../../auth/decorators/current-user.decorators';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { CreateLoanDto } from '../dto/create-loan.dto';
import { DisburseLoanDto } from '../dto/disburse-loan.dto';
import { QueryLoanDto } from '../dto/query-loan.dto';
import { RejectLoanDto } from '../dto/reject-loan.dto';
import { SimulateLoanDto } from '../dto/simulate-loan.dto';
import { CreateLoanPaymentDto } from '../dto/create-loan-payment.dto';
import { LoansService } from '../services/loans.service';
import { LoanPaymentsService } from '../services/loan-payments.service';

@ApiTags('Loans')
@ApiBearerAuth()
@Controller('loans')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LoansController {
  constructor(
    private readonly loansService: LoansService,
    private readonly loanPaymentsService: LoanPaymentsService,
  ) {}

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
    @CurrentUser() user: { firstName?: string; lastName?: string; email?: string },
    @Res() res: Response,
  ) {
    const safeFormat = format === 'xlsx' ? 'xlsx' : 'pdf';
    const userName =
      user?.email?.split('@')[0]?.toUpperCase() ||
      `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() ||
      undefined;
    return this.loansService.exportSimulation(dto, safeFormat, res, userName);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get()
  async findAll(@Query() query: QueryLoanDto) {
    return this.loansService.findAll(query);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.loansService.findOne(id);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Post()
  async create(
    @CurrentUser() user: { id: string },
    @Body() dto: CreateLoanDto,
  ) {
    return this.loansService.create(user.id, dto);
  }

  @Roles('ADMIN')
  @Patch(':id/approve')
  async approve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { id: string },
  ) {
    return this.loansService.approve(id, user.id);
  }

  @Roles('ADMIN')
  @Patch(':id/reject')
  async reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectLoanDto,
  ) {
    return this.loansService.reject(id, dto);
  }

  @Roles('ADMIN')
  @Patch(':id/cancel')
  async cancel(@Param('id', ParseUUIDPipe) id: string) {
    return this.loansService.cancel(id);
  }

  @Roles('ADMIN', 'CASHIER')
  @Post(':id/disburse')
  async disburse(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { id: string },
    @Body() dto: DisburseLoanDto,
  ) {
    return this.loansService.disburse(id, user.id, dto);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get(':id/schedule/export')
  async exportSchedule(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('format') format: 'pdf' | 'xlsx' = 'pdf',
    @Res() res: Response,
  ) {
    const safeFormat = format === 'xlsx' ? 'xlsx' : 'pdf';
    return this.loansService.exportSchedule(id, safeFormat, res);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get(':id/payment-quote')
  async getPaymentQuote(@Param('id', ParseUUIDPipe) id: string) {
    return this.loanPaymentsService.getNextPaymentQuote(id);
  }

  @Roles('ADMIN', 'CASHIER')
  @Post(':id/payments')
  async recordPayment(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { id: string },
    @Body() dto: CreateLoanPaymentDto,
  ) {
    return this.loanPaymentsService.recordPayment(id, user.id, dto);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get(':id/payments/:paymentId/voucher')
  async getPaymentVoucher(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @Res() res: Response,
  ) {
    const buffer = await this.loanPaymentsService.getVoucherPdf(id, paymentId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="comprobante-pago-${paymentId}.pdf"`,
    );
    return res.send(buffer);
  }
}
