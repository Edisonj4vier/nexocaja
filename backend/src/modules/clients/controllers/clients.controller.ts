import {
  Controller,
  Get,
  Post,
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
import { ClientsService } from '../services/clients.service';
import { CreateClientDto } from '../dto/create-client.dto';
import { UpdateClientDto } from '../dto/update-client.dto';
import { UpdateClientStatusDto } from '../dto/update-client-status.dto';
import { QueryClientDto } from '../dto/query-client.dto';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorators';

interface AuthenticatedUser {
  id: string;
  email: string;
  role: string;
}

@ApiTags('Clients')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('clients')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Post()
  create(
    @Body() dto: CreateClientDto,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.clientsService.create(dto, user?.id);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get()
  findAll(@Query() query: QueryClientDto) {
    return this.clientsService.findAll(query);
  }

  @Roles('ADMIN')
  @Get('export/excel')
  async exportExcel(@Query() query: QueryClientDto, @Res() res: Response) {
    const buffer = await this.clientsService.export(query, 'excel');
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename=clientes.xlsx',
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Roles('ADMIN')
  @Get('export/pdf')
  async exportPdf(@Query() query: QueryClientDto, @Res() res: Response) {
    const buffer = await this.clientsService.export(query, 'pdf');
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename=clientes.pdf',
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get(':id/360')
  findOne360(@Param('id', ParseUUIDPipe) id: string) {
    return this.clientsService.findOne360(id);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.clientsService.findOne(id);
  }

  @Roles('ADMIN', 'CASHIER', 'CUSTOMER_SERVICE')
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClientDto,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.clientsService.update(id, dto, user?.id);
  }

  @Roles('ADMIN')
  @Patch(':id/status')
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClientStatusDto,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.clientsService.updateStatus(id, dto, user?.id);
  }
}
