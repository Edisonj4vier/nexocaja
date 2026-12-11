import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { CreateLoanProductDto } from '../dto/create-loan-product.dto';
import { UpdateLoanProductDto } from '../dto/update-loan-product.dto';
import { LoanProductsService } from '../services/loan-products.service';

@ApiTags('Loan Products')
@ApiBearerAuth()
@Controller('loan-products')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LoanProductsController {
  constructor(private readonly loanProductsService: LoanProductsService) {}

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get()
  async findActive() {
    return this.loanProductsService.findActive();
  }

  @Roles('ADMIN')
  @Get('all')
  async findAll() {
    return this.loanProductsService.findAll();
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.loanProductsService.findOne(id);
  }

  @Roles('ADMIN')
  @Post()
  async create(@Body() dto: CreateLoanProductDto) {
    return this.loanProductsService.create(dto);
  }

  @Roles('ADMIN')
  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLoanProductDto,
  ) {
    return this.loanProductsService.update(id, dto);
  }
}
