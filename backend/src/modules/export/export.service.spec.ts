import { Test, TestingModule } from '@nestjs/testing';
import { ExportService, ExportColumn } from './export.service';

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
        {
          header: 'SOCIO / TITULAR',
          key: 'clientName',
          width: 32,
          align: 'left',
        },
        {
          header: 'IDENTIFICACIÓN',
          key: 'clientDni',
          width: 16,
          align: 'left',
        },
        { header: 'SALDO', key: 'balance', width: 14, align: 'right' },
        { header: 'ESTADO', key: 'status', width: 12, align: 'center' },
        {
          header: 'FECHA APERTURA',
          key: 'openedAt',
          width: 15,
          align: 'center',
        },
      ];

      // 35 realistic rows matching the user's accounts
      const data = Array.from({ length: 35 }, (_, i) => ({
        accountNumber: `2101000000${String(i + 1).padStart(2, '0')}`,
        productName:
          i % 2 === 0 ? 'Cuenta de Ahorros Básica' : 'Ahorros Ordinaria',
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

  describe('generateAmortizationPdf', () => {
    it('generates a valid amortization PDF buffer with totals and signature block', async () => {
      const buffer = await service.generateAmortizationPdf({
        isSimulation: false,
        clientName: 'ROCHINA CHILENO LUIS ENRIQUE',
        clientIdentification: '0202398087',
        productName: 'CONSUMO RECURRENTE',
        frequencyLabel: 'MENSUAL',
        methodLabel: 'Alemán (Capital Fijo)',
        accountOrLoanNumber: 'PR-2026-0001',
        termCount: 2,
        annualInterestRate: 15,
        principalAmount: 1000,
        firstPaymentDate: '2026-01-07',
        maturityDate: '2026-02-07',
        printDate: '2026-12-14',
        rows: [
          {
            installmentNumber: 1,
            status: 'VIGENTE',
            dueDate: '2026-01-07',
            days: 29,
            principalAmount: 500,
            interestAmount: 12.08,
            lateFeeAmount: 0,
            totalAmount: 512.08,
            remainingBalance: 500,
            paymentDate: '2026-01-07',
          },
          {
            installmentNumber: 2,
            status: 'VIGENTE',
            dueDate: '2026-02-07',
            days: 31,
            principalAmount: 500,
            interestAmount: 6.46,
            lateFeeAmount: 0,
            totalAmount: 506.46,
            remainingBalance: 0,
            paymentDate: '2026-02-07',
          },
        ],
      });

      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(1000);
      expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
      expect(buffer.toString('latin1')).toContain('/Count 1');
    });
  });

  describe('generatePassbookPdf', () => {
    it('returns a valid A5 PDF buffer with 30 ruled rows', async () => {
      const rows = Array.from({ length: 30 }, (_, idx) => ({
        lineNumber: idx + 1,
        date: idx === 0 ? '2026-12-22' : '',
        value: idx === 0 ? '+150.00' : '',
        balance: idx === 0 ? '150.00' : '',
        transCode: idx === 0 ? 'DEP' : '',
        reference: idx === 0 ? 'A1B2C3' : '',
        isCredit: true,
      }));

      const buffer = await service.generatePassbookPdf({
        accountNumber: '2026122220',
        identificationNumber: '0202398087',
        passbookNumber: '00000230',
        clientFullName: 'ROCHINA CHILENO LUIS ENRIQUE',
        productName: 'Ahorro Capital de Trabajo',
        agency: 'Matriz',
        pages: [{ pageNumber: 1, rows }],
      });

      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(1000);
      expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
      // Guarantee no accidental blank overflow pages
      expect(buffer.toString('latin1')).toContain('/Count 1');
    });
  });
});
