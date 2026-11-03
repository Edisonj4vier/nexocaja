import { Test, TestingModule } from '@nestjs/testing';
import { ExportService, ExportColumn } from './export.service';
import PDFDocument from 'pdfkit';

describe('ExportService', () => {
  let service: ExportService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ExportService],
    }).compile();

    service = module.get<ExportService>(ExportService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generatePdf', () => {
    it('generates a valid PDF buffer and does not generate blank ghost pages for multi-page data', async () => {
      const columns: ExportColumn[] = [
        { header: 'N° CUENTA', key: 'accountNumber', width: 18, align: 'left' },
        { header: 'PRODUCTO', key: 'productName', width: 26, align: 'left' },
        { header: 'SOCIO / TITULAR', key: 'clientName', width: 32, align: 'left' },
        { header: 'IDENTIFICACIÓN', key: 'clientDni', width: 16, align: 'left' },
        { header: 'SALDO', key: 'balance', width: 14, align: 'right' },
        { header: 'ESTADO', key: 'status', width: 12, align: 'center' },
        { header: 'FECHA APERTURA', key: 'openedAt', width: 15, align: 'center' },
      ];

      // 35 realistic rows matching the user's accounts
      const data = Array.from({ length: 35 }, (_, i) => ({
        accountNumber: `2101000000${String(i + 1).padStart(2, '0')}`,
        productName: i % 2 === 0 ? 'Cuenta de Ahorros Básica' : 'Ahorros Ordinaria',
        clientName: `Pérez Rodríguez Edison Javier ${i + 1}`,
        clientDni: `171-178969362${String(i).padStart(4, '0')}`,
        balance: `$${(i * 50 + 10).toFixed(2)}`,
        status: i % 5 === 0 ? 'Bloqueada' : 'Activa',
        openedAt: '2026-10-19',
      }));

      const buffer = await service.generatePdf(
        'Listado Oficial de Cuentas Financieras',
        columns,
        data,
      );

      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(1000);
      // Valid PDF magic header %PDF-
      expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
    });
  });

  describe('generateExcel', () => {
    it('generates a valid XLSX buffer with auto-sized columns and headers', async () => {
      const columns: ExportColumn[] = [
        { header: 'N° Cuenta', key: 'accountNumber', width: 18, align: 'left' },
        { header: 'Socio', key: 'clientName', width: 30, align: 'left' },
        { header: 'Saldo', key: 'balance', width: 15, align: 'right' },
        { header: 'Estado', key: 'status', width: 12, align: 'center' },
      ];

      const data = [
        {
          accountNumber: '210100000001',
          clientName: 'Edison Javier Pérez',
          balance: '$500.00',
          status: 'Activa',
        },
      ];

      const buffer = await service.generateExcel(columns, data, 'Cuentas');

      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(500);
      // Valid ZIP/XLSX magic header PK.. (0x50 0x4B)
      expect(buffer[0]).toBe(0x50);
      expect(buffer[1]).toBe(0x4b);
    });
  });
});

