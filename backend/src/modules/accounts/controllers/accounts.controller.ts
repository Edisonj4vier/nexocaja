import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Patch,
  Param,
  Query,
  ParseUUIDPipe,
  UseGuards,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AccountsService } from '../services/accounts.service';
import { CreateAccountDto } from '../dto/create-account.dto';
import { QueryAccountDto } from '../dto/query-account.dto';
import { UpdateAccountStatusDto } from '../dto/update-account-status.dto';
import { UpdateBeneficiariesDto } from '../dto/update-beneficiaries.dto';
import { StatementQueryDto } from '../dto/statement-query.dto';
import { PassbookQueryDto } from '../dto/passbook-query.dto';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorators';

interface AuthenticatedUser {
  id: string;
  email: string;
  role: string;
}

@ApiTags('Accounts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('accounts')
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Post()
  create(
    @Body() dto: CreateAccountDto,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.accountsService.create(dto, user?.id);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get()
  findAll(@Query() query: QueryAccountDto) {
    return this.accountsService.findAll(query);
  }

  @Roles('ADMIN')
  @Get('export/excel')
  async exportExcel(@Query() query: QueryAccountDto, @Res() res: Response) {
    const buffer = await this.accountsService.export(query, 'excel');
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename=cuentas.xlsx',
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Roles('ADMIN')
  @Get('export/pdf')
  async exportPdf(@Query() query: QueryAccountDto, @Res() res: Response) {
    const buffer = await this.accountsService.export(query, 'pdf');
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename=cuentas.pdf',
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.accountsService.findOne(id);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get(':id/statement')
  getStatement(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: StatementQueryDto,
  ) {
    return this.accountsService.getAccountStatement(
      id,
      query.startDate,
      query.endDate,
    );
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get(':id/statement/pdf')
  async exportStatementPdf(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: StatementQueryDto,
    @Res() res: Response,
  ) {
    const buffer = await this.accountsService.exportStatementPdf(
      id,
      query.startDate,
      query.endDate,
    );
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename=estado-cuenta-${id}.pdf`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Post(':id/passbook/issue')
  issuePassbook(@Param('id', ParseUUIDPipe) id: string) {
    return this.accountsService.issuePassbook(id);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get(':id/passbook')
  getPassbook(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PassbookQueryDto,
  ) {
    return this.accountsService.getPassbook(id, query);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get(':id/passbook/pdf')
  async exportPassbookPdf(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PassbookQueryDto,
    @Res() res: Response,
  ) {
    const buffer = await this.accountsService.exportPassbookPdf(id, query);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename=libreta-ahorros-${id}.pdf`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Put(':id/beneficiaries')
  updateBeneficiaries(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBeneficiariesDto,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.accountsService.updateBeneficiaries(id, dto, user?.id);
  }

  @Roles('ADMIN')
  @Patch(':id/status')
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAccountStatusDto,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.accountsService.updateStatus(id, dto, user?.id);
  }
}
