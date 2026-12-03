import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FinancialProductsService } from '../services/financial-products.service';
import { CreateFinancialProductDto } from '../dto/create-financial-product.dto';
import { UpdateFinancialProductDto } from '../dto/update-financial-product.dto';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';

@ApiTags('Financial Products')
@ApiBearerAuth()
@Controller('financial-products')
@UseGuards(JwtAuthGuard, RolesGuard)
export class FinancialProductsController {
  constructor(private readonly productsService: FinancialProductsService) {}

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get()
  async findActive() {
    return this.productsService.findActive();
  }

  @Roles('ADMIN')
  @Get('all')
  async findAll() {
    return this.productsService.findAll();
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.findOne(id);
  }

  @Roles('ADMIN')
  @Post()
  async create(@Body() dto: CreateFinancialProductDto) {
    return this.productsService.create(dto);
  }

  @Roles('ADMIN')
  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFinancialProductDto,
  ) {
    return this.productsService.update(id, dto);
  }
}
