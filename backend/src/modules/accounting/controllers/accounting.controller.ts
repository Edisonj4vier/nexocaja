import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorators';
import { AccountingService } from '../services/accounting.service';
import { CreateAccountingAccountDto } from '../dto/create-accounting-account.dto';
import { CreateBankCreditNoteDto } from '../dto/create-bank-credit-note.dto';
import { QueryAccountingAccountDto } from '../dto/query-accounting-account.dto';
import { UpdateAccountingAccountDto } from '../dto/update-accounting-account.dto';

@ApiTags('Accounting')
@ApiBearerAuth()
@Controller('accounting')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AccountingController {
  constructor(private readonly accountingService: AccountingService) {}

  @Get('balance-sheet')
  async getBalanceSheet() {
    return this.accountingService.getBalanceSheet();
  }

  @Get('accounts')
  async findAllAccounts(@Query() query: QueryAccountingAccountDto) {
    return this.accountingService.findAllAccounts(query);
  }

  @Get('accounts/:id')
  async findAccountById(@Param('id', ParseUUIDPipe) id: string) {
    return this.accountingService.findAccountById(id);
  }

  @Post('accounts')
  async createAccount(@Body() dto: CreateAccountingAccountDto) {
    return this.accountingService.createAccount(dto);
  }

  @Patch('accounts/:id')
  async updateAccount(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAccountingAccountDto,
  ) {
    return this.accountingService.updateAccount(id, dto);
  }

  @Get('bank-credit-notes')
  async listBankCreditNotes() {
    return this.accountingService.listBankCreditNotes();
  }

  @Post('bank-credit-notes')
  async createBankCreditNote(
    @Body() dto: CreateBankCreditNoteDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.accountingService.createBankCreditNote(dto, user.id);
  }
}
