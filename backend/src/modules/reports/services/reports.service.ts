import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { QueryReportDto, ReportFormat } from '../dto/query-report.dto';
import type { Response } from 'express';
import { startOfEcuadorDay, endOfEcuadorDay } from '../../../common/utils/date.util';
import { ExportService, ExportColumn } from '../../export/export.service';

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exportService: ExportService,
  ) {}

  async getClientsReport(query: QueryReportDto, res?: Response) {
    const where: any = {};
    if (query.status && ['ACTIVE', 'INACTIVE'].includes(query.status)) {
      where.status = query.status;
    }
    if (query.startDate || query.endDate) {
      where.createdAt = {};
      if (query.startDate && !Number.isNaN(new Date(query.startDate).getTime())) {
        where.createdAt.gte = startOfEcuadorDay(query.startDate);
      }
      if (query.endDate && !Number.isNaN(new Date(query.endDate).getTime())) {
        where.createdAt.lte = endOfEcuadorDay(query.endDate);
      }
      if (Object.keys(where.createdAt).length === 0) {
        delete where.createdAt;
      }
    }

    const clients = await this.prisma.client.findMany({
      where,
      include: {
        accounts: true,
      },
      orderBy: { lastName: 'asc' },
    });

    const data = clients.map((c) => {
      const totalBalance = c.accounts.reduce(
        (sum, a) => sum + Number(a.balance),
        0,
      );
      return {
        id: c.id,
        identificationType: c.identificationType,
        identificationNumber: c.identificationNumber,
        fullName: `${c.firstName} ${c.lastName}`,
        phone: c.phone || '-',
        email: c.email || '-',
        status: c.status,
        accountsCount: c.accounts.length,
        totalBalance: totalBalance.toFixed(2),
        createdAt: c.createdAt.toISOString(),
      };
    });

    if (query.format === ReportFormat.XLSX && res) {
      return this.exportClientsExcel(data, res);
    }
    if (query.format === ReportFormat.PDF && res) {
      return this.exportClientsPdf(data, res);
    }

    return { total: data.length, data };
  }

  async getAccountsReport(query: QueryReportDto, res?: Response) {
    const where: any = {};
    if (query.status && ['ACTIVE', 'INACTIVE'].includes(query.status)) {
      where.status = query.status;
    }
    if (query.startDate || query.endDate) {
      where.openedAt = {};
      if (query.startDate && !Number.isNaN(new Date(query.startDate).getTime())) {
        where.openedAt.gte = startOfEcuadorDay(query.startDate);
      }
      if (query.endDate && !Number.isNaN(new Date(query.endDate).getTime())) {
        where.openedAt.lte = endOfEcuadorDay(query.endDate);
      }
      if (Object.keys(where.openedAt).length === 0) {
        delete where.openedAt;
      }
    }

    const accounts = await this.prisma.account.findMany({
      where,
      include: {
        client: true,
      },
      orderBy: { openedAt: 'desc' },
    });

    const data = accounts.map((a) => ({
      id: a.id,
      accountNumber: a.accountNumber,
      clientName: a.client ? `${a.client.firstName} ${a.client.lastName}` : '-',
      clientIdentification: a.client ? a.client.identificationNumber : '-',
      balance: Number(a.balance).toFixed(2),
      status: a.status,
      openedAt: a.openedAt.toISOString(),
    }));

    if (query.format === ReportFormat.XLSX && res) {
      return this.exportAccountsExcel(data, res);
    }
    if (query.format === ReportFormat.PDF && res) {
      return this.exportAccountsPdf(data, res);
    }

    return { total: data.length, data };
  }

  async getMovementsReport(query: QueryReportDto, res?: Response) {
    const where: any = {};
    if (query.type && ['DEPOSIT', 'WITHDRAWAL'].includes(query.type)) {
      where.type = query.type as any;
    }
    if (query.accountId) where.accountId = query.accountId;
    if (query.cashRegisterId) where.cashRegisterId = query.cashRegisterId;
    if (query.userId) where.userId = query.userId;

    if (query.startDate || query.endDate) {
      where.createdAt = {};
      if (query.startDate && !Number.isNaN(new Date(query.startDate).getTime())) {
        where.createdAt.gte = startOfEcuadorDay(query.startDate);
      }
      if (query.endDate && !Number.isNaN(new Date(query.endDate).getTime())) {
        where.createdAt.lte = endOfEcuadorDay(query.endDate);
      }
      if (Object.keys(where.createdAt).length === 0) {
        delete where.createdAt;
      }
    }

    const movements = await this.prisma.movement.findMany({
      where,
      include: {
        account: {
          include: { client: true },
        },
        user: true,
        cashRegister: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    let totalDeposits = 0;
    let totalWithdrawals = 0;

    const data = movements.map((m) => {
      const amountNum = Number(m.amount);
      if (m.type === 'DEPOSIT') totalDeposits += amountNum;
      if (m.type === 'WITHDRAWAL') totalWithdrawals += amountNum;

      return {
        id: m.id,
        type: m.type,
        amount: amountNum.toFixed(2),
        accountNumber: m.account?.accountNumber || '-',
        clientName: m.account?.client
          ? `${m.account.client.firstName} ${m.account.client.lastName}`
          : '-',
        cashier: m.user ? `${m.user.firstName} ${m.user.lastName}` : '-',
        observations: m.observations || '-',
        createdAt: m.createdAt.toISOString(),
      };
    });

    const summary = {
      totalMovements: data.length,
      totalDeposits: totalDeposits.toFixed(2),
      totalWithdrawals: totalWithdrawals.toFixed(2),
      netFlow: (totalDeposits - totalWithdrawals).toFixed(2),
    };

    if (query.format === ReportFormat.XLSX && res) {
      return this.exportMovementsExcel(data, summary, res);
    }
    if (query.format === ReportFormat.PDF && res) {
      return this.exportMovementsPdf(data, summary, res);
    }

    return { summary, data };
  }

  async getCashRegistersReport(query: QueryReportDto, res?: Response) {
    const where: any = {};
    if (query.status && ['OPEN', 'CLOSED'].includes(query.status)) {
      where.status = query.status as any;
    }
    if (query.userId) where.userId = query.userId;

    if (query.startDate || query.endDate) {
      where.openedAt = {};
      if (query.startDate && !Number.isNaN(new Date(query.startDate).getTime())) {
        where.openedAt.gte = startOfEcuadorDay(query.startDate);
      }
      if (query.endDate && !Number.isNaN(new Date(query.endDate).getTime())) {
        where.openedAt.lte = endOfEcuadorDay(query.endDate);
      }
      if (Object.keys(where.openedAt).length === 0) {
        delete where.openedAt;
      }
    }

    const registers = await this.prisma.cashRegister.findMany({
      where,
      include: {
        user: true,
        movements: true,
      },
      orderBy: { openedAt: 'desc' },
    });

    const data = registers.map((r) => {
      const deposits = r.movements
        .filter((m) => m.type === 'DEPOSIT')
        .reduce((sum, m) => sum + Number(m.amount), 0);
      const withdrawals = r.movements
        .filter((m) => m.type === 'WITHDRAWAL')
        .reduce((sum, m) => sum + Number(m.amount), 0);
      const opening = Number(r.openingBalance);
      const calculatedCurrent = opening + deposits - withdrawals;

      return {
        id: r.id,
        cashier: r.user ? `${r.user.firstName} ${r.user.lastName}` : '-',
        status: r.status,
        openingBalance: opening.toFixed(2),
        closingBalance: r.closingBalance
          ? Number(r.closingBalance).toFixed(2)
          : calculatedCurrent.toFixed(2),
        movementsCount: r.movements.length,
        openedAt: r.openedAt.toISOString(),
        closedAt: r.closedAt ? r.closedAt.toISOString() : '-',
        observations: r.observations || '-',
      };
    });

    if (query.format === ReportFormat.XLSX && res) {
      return this.exportCashRegistersExcel(data, res);
    }
    if (query.format === ReportFormat.PDF && res) {
      return this.exportCashRegistersPdf(data, res);
    }

    return { total: data.length, data };
  }

  private async exportClientsExcel(data: any[], res: Response) {
    const columns: ExportColumn[] = [
      { header: 'Tipo Doc.', key: 'identificationType', width: 14, align: 'center' },
      { header: 'Identificación', key: 'identificationNumber', width: 18, align: 'left' },
      { header: 'Nombre Completo', key: 'fullName', width: 32, align: 'left' },
      { header: 'Teléfono', key: 'phone', width: 16, align: 'left' },
      { header: 'Email', key: 'email', width: 28, align: 'left' },
      { header: 'Estado', key: 'status', width: 14, align: 'center' },
      { header: 'Cuentas', key: 'accountsCount', width: 12, align: 'center' },
      { header: 'Saldo Total ($)', key: 'totalBalance', width: 16, align: 'right' },
      { header: 'Fecha Registro', key: 'createdAt', width: 20, align: 'center' },
    ];

    const formattedData = data.map((c) => ({
      ...c,
      status: c.status === 'ACTIVE' ? 'Activo' : 'Inactivo',
      totalBalance: `$${Number(c.totalBalance).toFixed(2)}`,
    }));

    const buffer = await this.exportService.generateExcel(
      columns,
      formattedData,
      'Reporte de Clientes',
    );

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="reporte_clientes_${Date.now()}.xlsx"`,
    );
    res.send(buffer);
  }

  private async exportAccountsExcel(data: any[], res: Response) {
    const columns: ExportColumn[] = [
      { header: 'Número de Cuenta', key: 'accountNumber', width: 20, align: 'left' },
      { header: 'Cliente', key: 'clientName', width: 32, align: 'left' },
      { header: 'Identificación', key: 'clientIdentification', width: 18, align: 'left' },
      { header: 'Saldo ($)', key: 'balance', width: 16, align: 'right' },
      { header: 'Estado', key: 'status', width: 14, align: 'center' },
      { header: 'Fecha de Apertura', key: 'openedAt', width: 20, align: 'center' },
    ];

    const formatStatus = (s: string) => {
      switch (s) {
        case 'ACTIVE': return 'Activa';
        case 'BLOCKED': return 'Bloqueada';
        case 'INACTIVE': return 'Inactiva';
        default: return s;
      }
    };

    const formattedData = data.map((a) => ({
      ...a,
      status: formatStatus(a.status),
      balance: `$${Number(a.balance).toFixed(2)}`,
      openedAt: new Date(a.openedAt).toLocaleDateString('es-EC', { timeZone: 'America/Guayaquil' }),
    }));

    const buffer = await this.exportService.generateExcel(
      columns,
      formattedData,
      'Reporte de Cuentas',
    );

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="reporte_cuentas_${Date.now()}.xlsx"`,
    );
    res.send(buffer);
  }

  private async exportMovementsExcel(data: any[], summary: any, res: Response) {
    const columns: ExportColumn[] = [
      { header: 'Fecha y Hora', key: 'date', width: 20, align: 'center' },
      { header: 'Tipo', key: 'type', width: 15, align: 'center' },
      { header: 'Cuenta', key: 'accountNumber', width: 20, align: 'left' },
      { header: 'Cliente', key: 'clientName', width: 32, align: 'left' },
      { header: 'Cajero', key: 'cashier', width: 22, align: 'left' },
      { header: 'Monto ($)', key: 'amount', width: 16, align: 'right' },
      { header: 'Observaciones', key: 'observations', width: 28, align: 'left' },
    ];

    const formattedData = data.map((m) => ({
      date: new Date(m.createdAt).toLocaleString('es-EC', { timeZone: 'America/Guayaquil' }),
      type: m.type === 'DEPOSIT' ? 'Depósito' : 'Retiro',
      accountNumber: m.accountNumber,
      clientName: m.clientName,
      cashier: m.cashier,
      amount: `$${Number(m.amount).toFixed(2)}`,
      observations: m.observations || '-',
    }));

    const buffer = await this.exportService.generateExcel(
      columns,
      formattedData,
      'Reporte de Movimientos',
    );

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="reporte_movimientos_${Date.now()}.xlsx"`,
    );
    res.send(buffer);
  }

  private async exportCashRegistersExcel(data: any[], res: Response) {
    const columns: ExportColumn[] = [
      { header: 'Cajero / Usuario', key: 'cashier', width: 26, align: 'left' },
      { header: 'Estado', key: 'status', width: 14, align: 'center' },
      { header: 'Saldo Inicial ($)', key: 'openingBalance', width: 16, align: 'right' },
      { header: 'Saldo Cierre ($)', key: 'closingBalance', width: 18, align: 'right' },
      { header: 'N° Movimientos', key: 'movementsCount', width: 15, align: 'center' },
      { header: 'Apertura', key: 'openedAt', width: 20, align: 'center' },
      { header: 'Cierre', key: 'closedAt', width: 20, align: 'center' },
      { header: 'Observaciones', key: 'observations', width: 26, align: 'left' },
    ];

    const formattedData = data.map((r) => ({
      cashier: r.cashier,
      status: r.status === 'OPEN' ? 'Abierta' : 'Cerrada',
      openingBalance: `$${Number(r.openingBalance).toFixed(2)}`,
      closingBalance: r.closingBalance != null ? `$${Number(r.closingBalance).toFixed(2)}` : '-',
      movementsCount: r.movementsCount,
      openedAt: new Date(r.openedAt).toLocaleDateString('es-EC', { timeZone: 'America/Guayaquil' }),
      closedAt: r.closedAt ? new Date(r.closedAt).toLocaleDateString('es-EC', { timeZone: 'America/Guayaquil' }) : '-',
      observations: r.observations || '-',
    }));

    const buffer = await this.exportService.generateExcel(
      columns,
      formattedData,
      'Arqueo de Cajas',
    );

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="reporte_cajas_${Date.now()}.xlsx"`,
    );
    res.send(buffer);
  }

  private async exportClientsPdf(data: any[], res: Response) {
    const columns: ExportColumn[] = [
      { header: 'TIPO DOC.', key: 'identificationType', width: 12, align: 'center' },
      { header: 'IDENTIFICACIÓN', key: 'identificationNumber', width: 16, align: 'left' },
      { header: 'NOMBRE COMPLETO', key: 'fullName', width: 30, align: 'left' },
      { header: 'TELÉFONO', key: 'phone', width: 15, align: 'left' },
      { header: 'ESTADO', key: 'status', width: 12, align: 'center' },
      { header: 'N° CUENTAS', key: 'accountsCount', width: 12, align: 'center' },
      { header: 'SALDO TOTAL', key: 'totalBalance', width: 15, align: 'right' },
    ];

    const formattedData = data.map((c) => ({
      ...c,
      status: c.status === 'ACTIVE' ? 'Activo' : 'Inactivo',
      totalBalance: `$${Number(c.totalBalance).toFixed(2)}`,
    }));

    const buffer = await this.exportService.generatePdf(
      'Reporte de Clientes Registrados',
      columns,
      formattedData,
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="reporte_clientes_${Date.now()}.pdf"`,
    );
    res.send(buffer);
  }

  private async exportAccountsPdf(data: any[], res: Response) {
    const columns: ExportColumn[] = [
      { header: 'N° CUENTA', key: 'accountNumber', width: 18, align: 'left' },
      { header: 'CLIENTE', key: 'clientName', width: 30, align: 'left' },
      { header: 'IDENTIFICACIÓN', key: 'clientIdentification', width: 16, align: 'left' },
      { header: 'SALDO', key: 'balance', width: 14, align: 'right' },
      { header: 'ESTADO', key: 'status', width: 12, align: 'center' },
      { header: 'FECHA APERTURA', key: 'openedAt', width: 16, align: 'center' },
    ];

    const formatStatus = (s: string) => {
      switch (s) {
        case 'ACTIVE': return 'Activa';
        case 'BLOCKED': return 'Bloqueada';
        case 'INACTIVE': return 'Inactiva';
        default: return s;
      }
    };

    const formattedData = data.map((a) => ({
      ...a,
      status: formatStatus(a.status),
      balance: `$${Number(a.balance).toFixed(2)}`,
      openedAt: new Date(a.openedAt).toLocaleDateString('es-EC', { timeZone: 'America/Guayaquil' }),
    }));

    const buffer = await this.exportService.generatePdf(
      'Reporte de Cuentas de Ahorro',
      columns,
      formattedData,
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="reporte_cuentas_${Date.now()}.pdf"`,
    );
    res.send(buffer);
  }

  private async exportMovementsPdf(data: any[], summary: any, res: Response) {
    const columns: ExportColumn[] = [
      { header: 'Fecha y Hora', key: 'date', width: 18, align: 'center' },
      { header: 'Tipo', key: 'type', width: 14, align: 'center' },
      { header: 'Cuenta', key: 'accountNumber', width: 18, align: 'left' },
      { header: 'Cliente', key: 'clientName', width: 28, align: 'left' },
      { header: 'Cajero', key: 'cashier', width: 20, align: 'left' },
      { header: 'Monto ($)', key: 'amount', width: 14, align: 'right' },
      { header: 'Observaciones', key: 'observations', width: 22, align: 'left' },
    ];

    const formattedData = data.map((m) => ({
      date: new Date(m.createdAt).toLocaleString('es-EC', { timeZone: 'America/Guayaquil' }),
      type: m.type === 'DEPOSIT' ? 'Depósito' : 'Retiro',
      accountNumber: m.accountNumber,
      clientName: m.clientName,
      cashier: m.cashier,
      amount: `$${Number(m.amount).toFixed(2)}`,
      observations: m.observations || '-',
    }));

    const buffer = await this.exportService.generatePdf(
      `Reporte de Movimientos de Caja (Flujo Neto: $${summary.netFlow})`,
      columns,
      formattedData,
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="reporte_movimientos_${Date.now()}.pdf"`,
    );
    res.send(buffer);
  }

  private async exportCashRegistersPdf(data: any[], res: Response) {
    const columns: ExportColumn[] = [
      { header: 'Cajero / Usuario', key: 'cashier', width: 26, align: 'left' },
      { header: 'Estado', key: 'status', width: 12, align: 'center' },
      { header: 'Saldo Inicial', key: 'openingBalance', width: 15, align: 'right' },
      { header: 'Saldo Cierre', key: 'closingBalance', width: 15, align: 'right' },
      { header: 'Movimientos', key: 'movementsCount', width: 12, align: 'center' },
      { header: 'Apertura', key: 'openedAt', width: 18, align: 'center' },
      { header: 'Cierre', key: 'closedAt', width: 18, align: 'center' },
    ];

    const formattedData = data.map((r) => ({
      cashier: r.cashier,
      status: r.status === 'OPEN' ? 'Abierta' : 'Cerrada',
      openingBalance: `$${Number(r.openingBalance).toFixed(2)}`,
      closingBalance: r.closingBalance != null ? `$${Number(r.closingBalance).toFixed(2)}` : '-',
      movementsCount: r.movementsCount,
      openedAt: new Date(r.openedAt).toLocaleDateString('es-EC', { timeZone: 'America/Guayaquil' }),
      closedAt: r.closedAt ? new Date(r.closedAt).toLocaleDateString('es-EC', { timeZone: 'America/Guayaquil' }) : '-',
    }));

    const buffer = await this.exportService.generatePdf(
      'Reporte de Arqueo y Cierres de Caja',
      columns,
      formattedData,
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="reporte_cajas_${Date.now()}.pdf"`,
    );
    res.send(buffer);
  }

  async getLoansReport(query: QueryReportDto, res?: Response) {
    const where: any = {};
    if (
      query.status &&
      [
        'PENDING_APPROVAL',
        'APPROVED',
        'ACTIVE',
        'OVERDUE',
        'PAID_OFF',
        'REJECTED',
        'CANCELLED',
      ].includes(query.status)
    ) {
      where.status = query.status;
    }

    if (query.startDate || query.endDate) {
      where.requestedAt = {};
      if (query.startDate && !Number.isNaN(new Date(query.startDate).getTime())) {
        where.requestedAt.gte = startOfEcuadorDay(query.startDate);
      }
      if (query.endDate && !Number.isNaN(new Date(query.endDate).getTime())) {
        where.requestedAt.lte = endOfEcuadorDay(query.endDate);
      }
      if (Object.keys(where.requestedAt).length === 0) {
        delete where.requestedAt;
      }
    }

    const loans = await this.prisma.loan.findMany({
      where,
      include: {
        client: true,
        product: true,
      },
      orderBy: { requestedAt: 'desc' },
    });

    const data = loans.map((l) => ({
      id: l.id,
      loanNumber: l.loanNumber,
      clientName: `${l.client.lastName} ${l.client.firstName}`,
      clientDni: l.client.identificationNumber,
      productName: l.product.name,
      principalAmount: Number(l.principalAmount).toFixed(2),
      outstandingPrincipal: Number(l.outstandingPrincipal).toFixed(2),
      interestRate: `${Number(l.interestRate).toFixed(2)}%`,
      termCount: l.termCount,
      amortizationMethod: l.amortizationMethod === 'FRENCH' ? 'Francés' : 'Alemán',
      status: l.status,
      requestedAt: l.requestedAt.toISOString(),
    }));

    if (query.format === ReportFormat.XLSX && res) {
      const columns: ExportColumn[] = [
        { header: 'N° Préstamo', key: 'loanNumber', width: 16, align: 'center' },
        { header: 'Socio', key: 'clientName', width: 28, align: 'left' },
        { header: 'Cédula/RUC', key: 'clientDni', width: 14, align: 'center' },
        { header: 'Línea Crédito', key: 'productName', width: 22, align: 'left' },
        { header: 'Monto ($)', key: 'principalAmount', width: 14, align: 'right' },
        { header: 'Saldo ($)', key: 'outstandingPrincipal', width: 14, align: 'right' },
        { header: 'Tasa', key: 'interestRate', width: 10, align: 'right' },
        { header: 'Cuotas', key: 'termCount', width: 9, align: 'center' },
        { header: 'Estado', key: 'status', width: 16, align: 'center' },
      ];
      const buffer = await this.exportService.generateExcel(
        columns,
        data,
        'Cartera de Préstamos',
      );
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="reporte_cartera_${Date.now()}.xlsx"`,
      );
      return res.send(buffer);
    }

    if (query.format === ReportFormat.PDF && res) {
      const columns: ExportColumn[] = [
        { header: 'N° Préstamo', key: 'loanNumber', width: 16, align: 'center' },
        { header: 'Socio', key: 'clientName', width: 28, align: 'left' },
        { header: 'Cédula', key: 'clientDni', width: 14, align: 'center' },
        { header: 'Línea', key: 'productName', width: 22, align: 'left' },
        { header: 'Monto ($)', key: 'principalAmount', width: 14, align: 'right' },
        { header: 'Saldo ($)', key: 'outstandingPrincipal', width: 14, align: 'right' },
        { header: 'Tasa', key: 'interestRate', width: 10, align: 'right' },
        { header: 'Estado', key: 'status', width: 16, align: 'center' },
      ];
      const buffer = await this.exportService.generatePdf(
        'Reporte de Cartera de Préstamos',
        columns,
        data,
      );
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="reporte_cartera_${Date.now()}.pdf"`,
      );
      return res.send(buffer);
    }

    return { total: data.length, data };
  }

  async getLoanDelinquencyReport(query: QueryReportDto, res?: Response) {
    const now = new Date();
    const msPerDay = 1000 * 60 * 60 * 24;

    const loans = await this.prisma.loan.findMany({
      where: {
        status: { in: ['ACTIVE', 'OVERDUE'] },
      },
      include: {
        client: true,
        product: true,
        installments: {
          where: { status: { not: 'PAID' } },
          orderBy: { dueDate: 'asc' },
        },
      },
      orderBy: { loanNumber: 'asc' },
    });

    const data: Array<{
      id: string;
      loanNumber: string;
      clientName: string;
      clientDni: string;
      productName: string;
      outstandingPrincipal: string;
      overdueInstallments: number;
      daysPastDue: number;
      bucket: string;
      oldestDueDate: string;
    }> = [];

    for (const loan of loans) {
      const overdueInsts = loan.installments.filter((inst) => {
        const dueWithGrace = new Date(inst.dueDate.getTime());
        dueWithGrace.setDate(dueWithGrace.getDate() + loan.graceDays);
        return dueWithGrace < now;
      });

      if (overdueInsts.length === 0) continue;

      const oldest = overdueInsts[0];
      const daysPastDue = Math.max(
        1,
        Math.floor((now.getTime() - oldest.dueDate.getTime()) / msPerDay),
      );

      let bucket = '1-30 días';
      if (daysPastDue > 90) bucket = '+90 días';
      else if (daysPastDue > 60) bucket = '61-90 días';
      else if (daysPastDue > 30) bucket = '31-60 días';

      data.push({
        id: loan.id,
        loanNumber: loan.loanNumber,
        clientName: `${loan.client.lastName} ${loan.client.firstName}`,
        clientDni: loan.client.identificationNumber,
        productName: loan.product.name,
        outstandingPrincipal: Number(loan.outstandingPrincipal).toFixed(2),
        overdueInstallments: overdueInsts.length,
        daysPastDue,
        bucket,
        oldestDueDate: oldest.dueDate.toISOString().split('T')[0],
      });
    }

    if (query.format === ReportFormat.XLSX && res) {
      const columns: ExportColumn[] = [
        { header: 'N° Préstamo', key: 'loanNumber', width: 16, align: 'center' },
        { header: 'Socio', key: 'clientName', width: 28, align: 'left' },
        { header: 'Cédula', key: 'clientDni', width: 14, align: 'center' },
        { header: 'Línea', key: 'productName', width: 22, align: 'left' },
        { header: 'Saldo Capital ($)', key: 'outstandingPrincipal', width: 16, align: 'right' },
        { header: 'Cuotas Venc.', key: 'overdueInstallments', width: 12, align: 'center' },
        { header: 'Días Mora', key: 'daysPastDue', width: 12, align: 'center' },
        { header: 'Tramo Mora', key: 'bucket', width: 14, align: 'center' },
      ];
      const buffer = await this.exportService.generateExcel(
        columns,
        data,
        'Morosidad por Tramos',
      );
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="reporte_morosidad_${Date.now()}.xlsx"`,
      );
      return res.send(buffer);
    }

    if (query.format === ReportFormat.PDF && res) {
      const columns: ExportColumn[] = [
        { header: 'N° Préstamo', key: 'loanNumber', width: 16, align: 'center' },
        { header: 'Socio', key: 'clientName', width: 28, align: 'left' },
        { header: 'Cédula', key: 'clientDni', width: 14, align: 'center' },
        { header: 'Saldo ($)', key: 'outstandingPrincipal', width: 15, align: 'right' },
        { header: 'Cuotas Venc.', key: 'overdueInstallments', width: 12, align: 'center' },
        { header: 'Días Mora', key: 'daysPastDue', width: 12, align: 'center' },
        { header: 'Tramo', key: 'bucket', width: 14, align: 'center' },
      ];
      const buffer = await this.exportService.generatePdf(
        'Reporte de Morosidad de Cartera por Tramos',
        columns,
        data,
      );
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="reporte_morosidad_${Date.now()}.pdf"`,
      );
      return res.send(buffer);
    }

    return { total: data.length, data };
  }
}
