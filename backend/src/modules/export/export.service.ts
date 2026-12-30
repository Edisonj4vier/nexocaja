import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { formatEcuadorDateYMD } from '../../common/utils/date.util';

export interface ExportColumn {
  header: string;
  key: string;
  width?: number;
  align?: 'left' | 'center' | 'right';
}

export interface AmortizationPdfRow {
  installmentNumber: number;
  status: string;
  dueDate: string;
  days: number;
  principalAmount: number;
  interestAmount: number;
  programmedSavingsAmount?: number;
  variableAmount?: number;
  lateFeeAmount: number;
  totalAmount: number;
  remainingBalance: number;
  paymentDate: string;
}

export interface AmortizationPdfPayload {
  title?: string;
  isSimulation?: boolean;
  clientName?: string;
  clientIdentification?: string;
  guarantors?: Array<{
    fullName: string;
    identificationNumber?: string;
    relationship?: string;
  }>;
  productName: string;
  frequencyLabel: string;
  methodLabel: string;
  accountOrLoanNumber: string;
  termCount: number;
  annualInterestRate: number;
  principalAmount: number;
  maturityDate: string;
  firstPaymentDate: string;
  printDate?: string;
  userName?: string;
  rows: AmortizationPdfRow[];
}

@Injectable()
export class ExportService {
  async generateExcel(
    columns: ExportColumn[],
    data: Record<string, unknown>[],
    sheetTitle = 'Exportación',
  ): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Siete Colinas';
    workbook.created = new Date();
    const worksheet = workbook.addWorksheet(sheetTitle.substring(0, 31));

    // Institution Branding Title Row
    worksheet.mergeCells(1, 1, 1, columns.length);
    const titleCell = worksheet.getCell(1, 1);
    titleCell.value = 'Siete Colinas - Caja Comunal';
    titleCell.font = {
      name: 'Calibri',
      size: 13,
      bold: true,
      color: { argb: 'FF059669' },
    };
    worksheet.getRow(1).height = 22;

    // Subtitle & Date Row
    worksheet.mergeCells(2, 1, 2, columns.length);
    const subCell = worksheet.getCell(2, 1);
    subCell.value = `${sheetTitle}  |  Generado: ${new Date().toLocaleString('es-EC', { timeZone: 'America/Guayaquil' })}`;
    subCell.font = {
      name: 'Calibri',
      size: 9.5,
      italic: true,
      color: { argb: 'FF64748B' },
    };
    worksheet.getRow(2).height = 17;

    // Blank spacer row
    worksheet.addRow([]);
    worksheet.getRow(3).height = 6;

    // Table Header (Row 4)
    const headerRow = worksheet.addRow(columns.map((c) => c.header));
    headerRow.height = 22;
    headerRow.eachCell((cell, colIndex) => {
      cell.font = {
        name: 'Calibri',
        size: 10,
        bold: true,
        color: { argb: 'FFFFFFFF' },
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E293B' },
      };
      const col = columns[colIndex - 1];
      cell.alignment = {
        vertical: 'middle',
        horizontal: col.align || 'left',
      };
    });

    // Data Rows (escape leading formula characters to prevent Excel formula injection)
    const sanitizeExcelCell = (val: unknown): unknown => {
      if (typeof val === 'string' && /^[=+\-@\t\r]/.test(val)) {
        return `'${val}`;
      }
      return val ?? '';
    };

    data.forEach((item, rIdx) => {
      const rowValues = columns.map((col) => sanitizeExcelCell(item[col.key]));
      const row = worksheet.addRow(rowValues);
      row.height = 18;
      const isEven = rIdx % 2 === 0;

      row.eachCell((cell, colIndex) => {
        cell.font = { name: 'Calibri', size: 9.5, color: { argb: 'FF0F172A' } };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: isEven ? 'FFFFFFFF' : 'FFF8FAFC' },
        };
        cell.border = {
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };
        const col = columns[colIndex - 1];
        cell.alignment = {
          vertical: 'middle',
          horizontal: col.align || 'left',
        };
      });
    });

    // Auto Column Widths
    columns.forEach((col, idx) => {
      const colLetter = worksheet.getColumn(idx + 1);
      let maxLen = col.header.length;
      data.forEach((row) => {
        const raw = row[col.key];
        const val =
          typeof raw === 'string' ||
          typeof raw === 'number' ||
          typeof raw === 'boolean'
            ? String(raw)
            : '';
        if (val.length > maxLen) maxLen = val.length;
      });
      colLetter.width = Math.min(42, Math.max(12, maxLen + 3));
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  async generatePdf(
    title: string,
    columns: ExportColumn[],
    data: Record<string, unknown>[],
  ): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        margin: 35,
        size: 'A4',
        layout: 'landscape',
        bufferPages: true,
        info: {
          Title: title,
          Author: 'Siete Colinas - Caja Comunal',
          Creator: 'Siete Colinas Core Financiero',
        },
      });
      const buffers: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => buffers.push(chunk));
      doc.on('end', () => {
        resolve(Buffer.concat(buffers));
      });
      doc.on('error', reject);

      const margin = 35;
      const printableWidth = doc.page.width - margin * 2;
      const totalWeight = columns.reduce((acc, c) => acc + (c.width || 20), 0);

      // Proportional column widths
      let cx = margin;
      const computedCols = columns.map((col, idx) => {
        const w =
          idx === columns.length - 1
            ? margin + printableWidth - cx
            : Math.floor(((col.width || 20) / totalWeight) * printableWidth);
        const colObj = { ...col, computedWidth: w, x: cx };
        cx += w;
        return colObj;
      });

      // Header
      this.renderPdfHeader(doc, title, data.length);

      let currentY = 88;
      const headerHeight = 20;

      const drawTableHeader = (y: number) => {
        doc.rect(margin, y, printableWidth, headerHeight).fill('#1E293B');
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.5);
        computedCols.forEach((col) => {
          doc.text(col.header, col.x + 4, y + 6, {
            width: col.computedWidth - 8,
            align: col.align || 'left',
          });
        });
      };

      drawTableHeader(currentY);
      currentY += headerHeight;

      // Draw Rows
      data.forEach((row, idx) => {
        doc.font('Helvetica').fontSize(8);

        // Dynamic row height
        let maxTextHeight = 11;
        computedCols.forEach((col) => {
          const raw = row[col.key];
          const text =
            typeof raw === 'string' ||
            typeof raw === 'number' ||
            typeof raw === 'boolean'
              ? String(raw)
              : '';
          const h = doc.heightOfString(text, { width: col.computedWidth - 8 });
          if (h > maxTextHeight) maxTextHeight = h;
        });
        const rowHeight = maxTextHeight + 6;

        // Page break check
        if (currentY + rowHeight > doc.page.height - 40) {
          doc.addPage();
          currentY = 35;
          drawTableHeader(currentY);
          currentY += headerHeight;
        }

        const isEven = idx % 2 === 0;
        if (!isEven) {
          doc.rect(margin, currentY, printableWidth, rowHeight).fill('#F8FAFC');
        }

        // Row bottom border
        doc
          .moveTo(margin, currentY + rowHeight)
          .lineTo(margin + printableWidth, currentY + rowHeight)
          .lineWidth(0.5)
          .stroke('#E2E8F0');

        doc.fillColor('#0F172A').font('Helvetica').fontSize(8);
        computedCols.forEach((col) => {
          const raw = row[col.key];
          const text =
            typeof raw === 'string' ||
            typeof raw === 'number' ||
            typeof raw === 'boolean'
              ? String(raw)
              : '';
          doc.text(text, col.x + 4, currentY + 3, {
            width: col.computedWidth - 8,
            align: col.align || 'left',
          });
        });

        currentY += rowHeight;
      });

      this.renderPdfFooter(doc);
      doc.end();
    });
  }

  async generateCooperativeStatementPdf(statement: {
    account: {
      accountNumber: string;
      productName?: string;
      productType?: string;
      agency?: string;
      status?: string;
    };
    client: {
      fullName: string;
      identificationNumber: string;
      phone?: string;
      address?: string;
      memberCode?: string;
    };
    period: {
      startDate: string;
      endDate: string;
    };
    conciliation: {
      saldoAnterior: number;
      totalCreditos: number;
      totalDebitos: number;
      saldoActual: number;
      saldoPromedio?: number;
    };
    movements: Array<{
      date: string;
      time: string;
      transaction: string;
      detail: string;
      document: string;
      debit: number;
      credit: number;
      balance: number;
    }>;
  }): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        margins: { top: 30, bottom: 0, left: 30, right: 30 },
        size: 'A4',
        layout: 'portrait',
        bufferPages: true,
        info: {
          Title: `Estado de Cuenta - ${statement.account.accountNumber} - ${statement.client.fullName}`,
          Author: 'Siete Colinas - Caja Comunal',
          Creator: 'Siete Colinas Core Financiero',
        },
      });
      const buffers: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const pageWidth = doc.page.width; // 595.28
      const margin = 30;
      const contentWidth = pageWidth - margin * 2; // 535.28

      doc.rect(0, 0, pageWidth, 8).fill('#059669');

      doc.fillColor('#0F172A').fontSize(15).font('Helvetica-Bold');
      doc.text('CAJA COMUNAL SIETE COLINAS', margin, 24);
      doc.fontSize(8.5).font('Helvetica').fillColor('#059669');
      doc.text(
        'CAJA DE AHORRO Y CRÉDITO COMUNITARIA: Generando confianza y desarrollo',
        margin,
        42,
      );

      // Boxed Title "ESTADO DE CUENTA"
      const titleBoxWidth = 160;
      const titleBoxHeight = 26;
      const titleBoxX = (pageWidth - titleBoxWidth) / 2;
      doc
        .roundedRect(titleBoxX, 60, titleBoxWidth, titleBoxHeight, 4)
        .lineWidth(1.5)
        .stroke('#059669');
      doc.fillColor('#0F172A').fontSize(12).font('Helvetica-Bold');
      doc.text('ESTADO DE CUENTA', titleBoxX, 68, {
        width: titleBoxWidth,
        align: 'center',
      });

      const topBoxesY = 96;
      const colWidth = (contentWidth - 12) / 2; // ~261.6
      const boxHeight = 100;

      // Left Box: Socio & Cuenta
      doc
        .roundedRect(margin, topBoxesY, colWidth, boxHeight, 5)
        .lineWidth(0.8)
        .stroke('#CBD5E1');
      doc.fillColor('#0F172A').fontSize(8).font('Helvetica-Bold');
      doc.text('INFORMACIÓN DE LA CUENTA', margin + 10, topBoxesY + 8);
      doc
        .moveTo(margin + 10, topBoxesY + 20)
        .lineTo(margin + colWidth - 10, topBoxesY + 20)
        .lineWidth(0.5)
        .stroke('#E2E8F0');

      doc.fontSize(7.5).font('Helvetica').fillColor('#475569');
      const leftDetails = [
        { label: 'Socio:', val: statement.client.fullName },
        {
          label: 'Identificación:',
          val: statement.client.identificationNumber,
        },
        { label: 'N° Cuenta:', val: statement.account.accountNumber },
        { label: 'Producto:', val: statement.account.productName || 'AHORROS' },
        { label: 'Teléfono:', val: statement.client.phone || 'S/N' },
        {
          label: 'Dirección:',
          val: statement.client.address || 'No registrada',
        },
      ];

      let ly = topBoxesY + 24;
      leftDetails.forEach((item) => {
        doc
          .font('Helvetica-Bold')
          .fillColor('#334155')
          .text(item.label, margin + 10, ly, { width: 75 });
        doc
          .font('Helvetica')
          .fillColor('#0F172A')
          .text(item.val, margin + 85, ly, {
            width: colWidth - 95,
            ellipsis: true,
          });
        ly += 12;
      });

      // Right Box: Conciliación
      const rightBoxX = margin + colWidth + 12;
      doc
        .roundedRect(rightBoxX, topBoxesY, colWidth, boxHeight, 5)
        .lineWidth(0.8)
        .stroke('#CBD5E1');
      doc.fillColor('#0F172A').fontSize(8).font('Helvetica-Bold');
      doc.text('CONCILIACIÓN Y CORTE', rightBoxX + 10, topBoxesY + 8);
      doc
        .font('Helvetica')
        .fontSize(7)
        .fillColor('#64748B')
        .text(
          `Periodo: ${statement.period.startDate} al ${statement.period.endDate}`,
          rightBoxX + 120,
          topBoxesY + 9,
          { align: 'right', width: colWidth - 130 },
        );
      doc
        .moveTo(rightBoxX + 10, topBoxesY + 20)
        .lineTo(rightBoxX + colWidth - 10, topBoxesY + 20)
        .lineWidth(0.5)
        .stroke('#E2E8F0');

      const concDetails = [
        {
          label: 'SALDO ANTERIOR:',
          val: `$ ${Number(statement.conciliation.saldoAnterior).toFixed(2)}`,
          color: '#334155',
        },
        {
          label: '(+) CRÉDITOS:',
          val: `$ ${Number(statement.conciliation.totalCreditos).toFixed(2)}`,
          color: '#059669',
        },
        {
          label: '(-) DÉBITOS:',
          val: `$ ${Number(statement.conciliation.totalDebitos).toFixed(2)}`,
          color: '#DC2626',
        },
        {
          label: '(=) SALDO ACTUAL:',
          val: `$ ${Number(statement.conciliation.saldoActual).toFixed(2)}`,
          color: '#0F172A',
          bold: true,
        },
      ];

      let ry = topBoxesY + 25;
      concDetails.forEach((item) => {
        doc
          .font(item.bold ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(item.bold ? 8.5 : 7.5)
          .fillColor('#475569');
        doc.text(item.label, rightBoxX + 10, ry, { width: 120 });
        doc
          .font(item.bold ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(item.bold ? 8.5 : 7.5)
          .fillColor(item.color);
        doc.text(item.val, rightBoxX + 130, ry, {
          width: colWidth - 140,
          align: 'right',
        });
        ry += 15;
      });

      // Security Seal Banner (Crisp Vector Graphic - zero UTF-8 font encoding artifacts)
      const bannerY = topBoxesY + boxHeight + 8;
      doc.roundedRect(margin, bannerY, contentWidth, 22, 4).fill('#F8FAFC');
      doc.roundedRect(margin, bannerY, contentWidth, 22, 4).stroke('#E2E8F0');

      // Native Vector Shield with Checkmark
      doc.save();
      const sx = margin + 15;
      const sy = bannerY + 5;
      doc
        .moveTo(sx - 5.5, sy)
        .lineTo(sx + 5.5, sy)
        .lineTo(sx + 5.5, sy + 4)
        .quadraticCurveTo(sx + 5.5, sy + 9.5, sx, sy + 12)
        .quadraticCurveTo(sx - 5.5, sy + 9.5, sx - 5.5, sy + 4)
        .closePath()
        .fillColor('#059669')
        .fill();

      // Checkmark inside shield
      doc
        .lineWidth(1.2)
        .strokeColor('#FFFFFF')
        .lineCap('round')
        .lineJoin('round');
      doc
        .moveTo(sx - 2.8, sy + 5.5)
        .lineTo(sx - 0.6, sy + 8)
        .lineTo(sx + 3, sy + 3.8)
        .stroke();
      doc.restore();

      doc.fillColor('#059669').fontSize(7.5).font('Helvetica-Bold');
      doc.text(
        'PRODUCTO PROTEGIDO POR EL FONDO DE RESGUARDO COMUNITARIO SIETE COLINAS',
        margin + 28,
        bannerY + 7,
      );
      doc.fillColor('#64748B').fontSize(7).font('Helvetica');
      doc.text(
        'Verificación oficial de transacciones en línea',
        margin + contentWidth - 185,
        bannerY + 7,
        { align: 'right', width: 175 },
      );

      let tableY = bannerY + 28;
      const columns = [
        { header: 'Fecha', width: 55, align: 'left' },
        { header: 'Hora', width: 42, align: 'left' },
        { header: 'Transacción', width: 110, align: 'left' },
        { header: 'Detalle', width: 100, align: 'left' },
        { header: 'Documento', width: 68, align: 'left' },
        { header: 'Débitos', width: 50, align: 'right' },
        { header: 'Créditos', width: 50, align: 'right' },
        { header: 'Saldo', width: 60, align: 'right' },
      ];

      const drawTableHeader = (y: number) => {
        doc.rect(margin, y, contentWidth, 18).fill('#1E293B');
        doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
        let cx = margin;
        columns.forEach((col) => {
          doc.text(col.header, cx + 4, y + 5, {
            width: col.width - 8,
            align: col.align as 'left' | 'right' | 'center' | 'justify',
          });
          cx += col.width;
        });
      };

      drawTableHeader(tableY);
      tableY += 18;

      // Table Rows
      doc.fontSize(7).font('Helvetica');
      statement.movements.forEach((m, idx) => {
        if (tableY > doc.page.height - 50) {
          doc.addPage();
          tableY = 40;
          drawTableHeader(tableY);
          tableY += 18;
        }

        const isEven = idx % 2 === 0;
        if (isEven) {
          doc.rect(margin, tableY, contentWidth, 16).fill('#F8FAFC');
        }

        doc.fillColor('#0F172A').font('Helvetica');
        let cx = margin;

        // Fecha
        doc.text(m.date, cx + 4, tableY + 4, { width: columns[0].width - 8 });
        cx += columns[0].width;

        // Hora
        doc.text(m.time, cx + 4, tableY + 4, { width: columns[1].width - 8 });
        cx += columns[1].width;

        // Transacción
        doc.font('Helvetica-Bold').text(m.transaction, cx + 4, tableY + 4, {
          width: columns[2].width - 8,
          ellipsis: true,
        });
        cx += columns[2].width;

        // Detalle
        doc
          .font('Helvetica')
          .fillColor('#64748B')
          .text(m.detail || 'Ventanilla', cx + 4, tableY + 4, {
            width: columns[3].width - 8,
            ellipsis: true,
          });
        cx += columns[3].width;

        // Documento
        doc
          .fillColor('#0F172A')
          .font('Helvetica')
          .text(m.document, cx + 4, tableY + 4, {
            width: columns[4].width - 8,
          });
        cx += columns[4].width;

        // Débitos
        doc.fillColor(m.debit > 0 ? '#DC2626' : '#94A3B8');
        doc.text(
          m.debit > 0 ? Number(m.debit).toFixed(2) : '0.00',
          cx + 4,
          tableY + 4,
          { width: columns[5].width - 8, align: 'right' },
        );
        cx += columns[5].width;

        // Créditos
        doc.fillColor(m.credit > 0 ? '#059669' : '#94A3B8');
        doc.text(
          m.credit > 0 ? Number(m.credit).toFixed(2) : '0.00',
          cx + 4,
          tableY + 4,
          { width: columns[6].width - 8, align: 'right' },
        );
        cx += columns[6].width;

        // Saldo
        doc.font('Helvetica-Bold').fillColor('#0F172A');
        doc.text(Number(m.balance).toFixed(2), cx + 4, tableY + 4, {
          width: columns[7].width - 8,
          align: 'right',
        });

        tableY += 16;
      });

      // Bottom border of table
      doc
        .moveTo(margin, tableY)
        .lineTo(margin + contentWidth, tableY)
        .lineWidth(0.5)
        .stroke('#CBD5E1');

      // Page numbers in footer
      this.renderPdfFooter(doc);
      doc.end();
    });
  }

  async generateTransactionVoucherPdf(voucher: {
    documentNumber: string;
    type: 'DEPOSIT' | 'WITHDRAWAL' | 'LOAN_DISBURSEMENT' | 'LOAN_PAYMENT';
    amount: number;
    createdAt: Date | string;
    clientName: string;
    clientDni?: string;
    accountNumber: string;
    productName?: string;
    cashierName: string;
    agency?: string;
    previousBalance: number;
    newBalance: number;
    observations?: string | null;
  }): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      // 80mm roll or compact receipt page
      const doc = new PDFDocument({
        margin: 20,
        size: [280, 520],
        bufferPages: true,
        info: {
          Title: `Comprobante ${voucher.documentNumber} - Siete Colinas`,
          Author: 'Siete Colinas - Caja Comunal',
          Creator: 'Siete Colinas Core Financiero',
        },
      });
      const buffers: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const width = 280;
      const isCredit =
        voucher.type === 'DEPOSIT' || voucher.type === 'LOAN_DISBURSEMENT';
      const titleText =
        voucher.type === 'LOAN_DISBURSEMENT'
          ? '¡Desembolso acreditado!'
          : voucher.type === 'LOAN_PAYMENT'
            ? '¡Débito por pago de cuota!'
            : voucher.type === 'DEPOSIT'
              ? '¡Depósito exitoso!'
              : '¡Retiro exitoso!';

      // Header Bar
      doc.rect(0, 0, width, 6).fill(isCredit ? '#059669' : '#E11D48');

      // Brand Logo / Title
      doc.fillColor('#0F172A').fontSize(14).font('Helvetica-Bold');
      doc.text('SIETE COLINAS', 0, 18, { align: 'center', width });
      doc.fillColor('#64748B').fontSize(7.5).font('Helvetica');
      doc.text('Caja de Ahorro y Crédito Comunitaria', 0, 34, {
        align: 'center',
        width,
      });

      // Circular Success Badge
      const circleY = 62;
      doc.circle(width / 2, circleY, 15).fill(isCredit ? '#059669' : '#E11D48');
      doc.save();
      doc
        .lineWidth(2)
        .strokeColor('#FFFFFF')
        .lineCap('round')
        .lineJoin('round');
      doc
        .moveTo(width / 2 - 5, circleY)
        .lineTo(width / 2 - 1, circleY + 4)
        .lineTo(width / 2 + 5, circleY - 4)
        .stroke();
      doc.restore();

      // Title
      doc.fillColor('#0F172A').fontSize(11).font('Helvetica-Bold');
      doc.text(titleText, 0, 84, { align: 'center', width });

      // Big Amount
      doc
        .fillColor(isCredit ? '#059669' : '#E11D48')
        .fontSize(22)
        .font('Helvetica-Bold');
      doc.text(`$${Number(voucher.amount).toFixed(2)}`, 0, 102, {
        align: 'center',
        width,
      });

      // Socio & Date
      doc.fillColor('#334155').fontSize(9).font('Helvetica-Bold');
      doc.text(`A: ${voucher.clientName}`, 20, 134, {
        align: 'center',
        width: width - 40,
      });
      doc.fillColor('#64748B').fontSize(7.5).font('Helvetica');
      const formattedDate = new Date(voucher.createdAt).toLocaleString(
        'es-EC',
        {
          timeZone: 'America/Guayaquil',
          dateStyle: 'long',
          timeStyle: 'short',
        },
      );
      doc.text(`El ${formattedDate}`, 20, 148, {
        align: 'center',
        width: width - 40,
      });

      // Dotted Separator
      doc
        .moveTo(25, 168)
        .lineTo(width - 25, 168)
        .dash(3, { space: 3 })
        .stroke('#CBD5E1');
      doc.undash();

      // Transaction Details List (Pichincha / Produbanco style)
      const details = [
        { label: 'Cuenta:', val: voucher.accountNumber },
        { label: 'Tipo de producto:', val: voucher.productName || 'Ahorros' },
        {
          label: 'Institución:',
          val: `Siete Colinas - ${voucher.agency || 'Matriz'}`,
        },
        { label: 'N. de comprobante:', val: voucher.documentNumber },
        { label: 'Operador / Cajero:', val: voucher.cashierName },
        {
          label: 'Saldo anterior:',
          val: `$${Number(voucher.previousBalance).toFixed(2)}`,
        },
        {
          label: 'Saldo disponible:',
          val: `$${Number(voucher.newBalance).toFixed(2)}`,
          bold: true,
        },
      ];

      let dy = 180;
      details.forEach((item) => {
        doc
          .font(item.bold ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(7.5)
          .fillColor('#64748B');
        doc.text(item.label, 25, dy, { width: 100 });
        doc
          .font(item.bold ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(item.bold ? 8 : 7.5)
          .fillColor('#0F172A');
        doc.text(item.val, 125, dy, { width: width - 150, align: 'right' });
        dy += 16;
      });

      // Observations if any
      if (voucher.observations) {
        doc.font('Helvetica-Oblique').fontSize(7).fillColor('#64748B');
        doc.text(`Nota: ${voucher.observations}`, 25, dy, {
          width: width - 50,
          align: 'center',
        });
        dy += 14;
      }

      // Verification QR note
      doc
        .moveTo(25, dy + 6)
        .lineTo(width - 25, dy + 6)
        .dash(3, { space: 3 })
        .stroke('#CBD5E1');
      doc.undash();

      doc.fillColor('#64748B').fontSize(7).font('Helvetica');
      doc.text('Verificar la transacción con este comprobante.', 0, dy + 16, {
        align: 'center',
        width,
      });

      // Security hash simulation
      doc.fillColor('#94A3B8').fontSize(6).font('Courier');
      doc.text(
        `SEC-HASH: ${Buffer.from(voucher.documentNumber).toString('base64')}`,
        0,
        dy + 30,
        { align: 'center', width },
      );

      doc.end();
    });
  }

  private renderPdfHeader(
    doc: PDFKit.PDFDocument,
    title: string,
    totalCount?: number,
  ) {
    const margin = 35;
    // Top brand bar
    doc.rect(0, 0, doc.page.width, 5).fill('#059669');

    // Title
    doc.fillColor('#0F172A').fontSize(14).font('Helvetica-Bold');
    doc.text('Siete Colinas - Caja Comunal', margin, 24);

    // Subtitle
    doc.fontSize(9.5).font('Helvetica-Bold').fillColor('#059669');
    doc.text(title, margin, 42);

    // Right-aligned Metadata
    const rightWidth = 260;
    const rightX = doc.page.width - margin - rightWidth;
    doc.font('Helvetica').fontSize(7.5).fillColor('#64748B');
    const dateStr = new Date().toLocaleString('es-EC', {
      timeZone: 'America/Guayaquil',
      dateStyle: 'short',
      timeStyle: 'medium',
    });
    doc.text(`Fecha de emisión: ${dateStr}`, rightX, 26, {
      width: rightWidth,
      align: 'right',
    });
    if (typeof totalCount === 'number') {
      doc.text(`Total registros: ${totalCount}`, rightX, 39, {
        width: rightWidth,
        align: 'right',
      });
    }

    doc
      .moveTo(margin, 76)
      .lineTo(doc.page.width - margin, 76)
      .lineWidth(0.5)
      .stroke('#CBD5E1');
  }

  private renderPdfFooter(doc: PDFKit.PDFDocument) {
    const range = doc.bufferedPageRange();
    const totalPages = range.count;

    for (let i = range.start; i < range.start + totalPages; i++) {
      doc.switchToPage(i);
      const prevBottomMargin = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;

      const footerY = doc.page.height - 24;

      doc
        .moveTo(35, footerY - 5)
        .lineTo(doc.page.width - 35, footerY - 5)
        .lineWidth(0.5)
        .stroke('#E2E8F0');

      doc
        .fontSize(7.5)
        .font('Helvetica')
        .fillColor('#64748B')
        .text(
          `Siete Colinas - Caja Comunal  |  Documento Confidencial`,
          35,
          footerY,
          { width: (doc.page.width - 70) / 2, align: 'left', lineBreak: false },
        );

      doc
        .fontSize(7.5)
        .font('Helvetica-Bold')
        .fillColor('#64748B')
        .text(`Página ${i + 1} de ${totalPages}`, doc.page.width / 2, footerY, {
          width: (doc.page.width - 70) / 2,
          align: 'right',
          lineBreak: false,
        });

      doc.page.margins.bottom = prevBottomMargin;
    }
  }

  async generateLoanPaymentVoucherPdf(voucher: {
    receiptNumber: string;
    loanNumber: string;
    productName: string;
    clientName: string;
    clientDni?: string;
    paymentMethod: string;
    totalAmount: number;
    principalPaid: number;
    interestPaid: number;
    lateFeePaid: number;
    outstandingPrincipal: number;
    paymentDate: Date | string;
    cashierName: string;
    observations?: string | null;
  }): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        margin: 20,
        size: [280, 520],
        bufferPages: true,
        info: {
          Title: `Comprobante ${voucher.receiptNumber} - Siete Colinas`,
          Author: 'Siete Colinas - Caja Comunal',
          Creator: 'Siete Colinas Core Financiero',
        },
      });
      const buffers: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const width = 280;
      doc.rect(0, 0, width, 6).fill('#059669');

      doc.fillColor('#0F172A').fontSize(14).font('Helvetica-Bold');
      doc.text('SIETE COLINAS', 0, 18, { align: 'center', width });
      doc.fillColor('#64748B').fontSize(7.5).font('Helvetica');
      doc.text('Comprobante de Pago de Crédito', 0, 34, {
        align: 'center',
        width,
      });

      doc.fillColor('#0F172A').fontSize(11).font('Helvetica-Bold');
      doc.text('¡Pago de cuota exitoso!', 0, 62, { align: 'center', width });

      doc.fillColor('#059669').fontSize(22).font('Helvetica-Bold');
      doc.text(`$${Number(voucher.totalAmount).toFixed(2)}`, 0, 82, {
        align: 'center',
        width,
      });

      doc.fillColor('#334155').fontSize(9).font('Helvetica-Bold');
      doc.text(voucher.clientName, 20, 114, {
        align: 'center',
        width: width - 40,
      });
      doc.fillColor('#64748B').fontSize(7.5).font('Helvetica');
      const formattedDate = new Date(voucher.paymentDate).toLocaleString(
        'es-EC',
        {
          timeZone: 'America/Guayaquil',
          dateStyle: 'medium',
          timeStyle: 'short',
        },
      );
      doc.text(formattedDate, 20, 130, { align: 'center', width: width - 40 });

      let y = 158;
      doc
        .moveTo(20, y)
        .lineTo(width - 20, y)
        .lineWidth(0.5)
        .stroke('#CBD5E1');
      y += 12;

      const drawRow = (label: string, value: string, bold = false) => {
        doc
          .fillColor('#64748B')
          .fontSize(8)
          .font('Helvetica')
          .text(label, 20, y);
        doc
          .fillColor('#0F172A')
          .fontSize(8.5)
          .font(bold ? 'Helvetica-Bold' : 'Helvetica')
          .text(value, 110, y, { width: width - 130, align: 'right' });
        y += 17;
      };

      drawRow('N° Recibo:', voucher.receiptNumber, true);
      drawRow('Préstamo:', voucher.loanNumber, true);
      drawRow('Línea:', voucher.productName);
      if (voucher.clientDni) drawRow('Cédula/RUC:', voucher.clientDni);
      drawRow(
        'Forma Pago:',
        voucher.paymentMethod === 'CASH'
          ? 'Efectivo Ventanilla'
          : 'Débito a Cuenta',
      );

      y += 4;
      doc
        .moveTo(20, y)
        .lineTo(width - 20, y)
        .lineWidth(0.5)
        .stroke('#E2E8F0');
      y += 10;

      drawRow('Abono Capital:', `$${Number(voucher.principalPaid).toFixed(2)}`);
      drawRow('Interés:', `$${Number(voucher.interestPaid).toFixed(2)}`);
      drawRow('Mora:', `$${Number(voucher.lateFeePaid).toFixed(2)}`);
      drawRow(
        'Total Pagado:',
        `$${Number(voucher.totalAmount).toFixed(2)}`,
        true,
      );
      drawRow(
        'Saldo Capital:',
        `$${Number(voucher.outstandingPrincipal).toFixed(2)}`,
        true,
      );

      y += 4;
      doc
        .moveTo(20, y)
        .lineTo(width - 20, y)
        .lineWidth(0.5)
        .stroke('#E2E8F0');
      y += 10;
      drawRow('Cajero:', voucher.cashierName);
      if (voucher.observations) {
        doc
          .fillColor('#64748B')
          .fontSize(7.5)
          .font('Helvetica')
          .text(`Obs: ${voucher.observations}`, 20, y, {
            width: width - 40,
          });
      }

      doc
        .fillColor('#94A3B8')
        .fontSize(7)
        .text('Documento oficial generado por Siete Colinas', 20, 485, {
          align: 'center',
          width: width - 40,
        });

      doc.end();
    });
  }

  async generateAmortizationPdf(
    payload: AmortizationPdfPayload,
  ): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        margins: { top: 30, bottom: 0, left: 30, right: 30 },
        size: 'A4',
        layout: 'portrait',
        bufferPages: true,
        info: {
          Title: payload.title || 'Tabla de Amortización',
          Author: 'Siete Colinas - Caja Comunal',
          Creator: 'Siete Colinas Core Financiero',
        },
      });
      const buffers: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const pageWidth = doc.page.width; // 595.28
      const margin = 30;
      const contentWidth = pageWidth - margin * 2; // 535.28
      const printDate =
        payload.printDate ?? formatEcuadorDateYMD();

      // 1. Institutional Header
      doc
        .fillColor('#059669')
        .font('Helvetica-Bold')
        .fontSize(13)
        .text('SIETE COLINAS - CAJA COMUNAL', margin, 26, { width: 320 });
      doc
        .fillColor('#64748B')
        .font('Helvetica')
        .fontSize(8)
        .text('Sistema Core Financiero', margin, 42, { width: 320 });
      doc
        .fillColor('#475569')
        .font('Helvetica-Oblique')
        .fontSize(8)
        .text('Generando bienestar financiero comunitario', margin, 42, {
          width: contentWidth,
          align: 'right',
        });

      doc
        .moveTo(margin, 55)
        .lineTo(pageWidth - margin, 55)
        .lineWidth(1.2)
        .stroke('#1E293B');

      // 2. Document Title
      const docTitle = payload.isSimulation
        ? 'SIMULACIÓN TABLA DE AMORTIZACIÓN'
        : 'TABLA DE AMORTIZACIÓN';
      doc
        .fillColor('#0F172A')
        .font('Helvetica-Bold')
        .fontSize(11.5)
        .text(docTitle, margin, 64, { width: contentWidth, align: 'center' });

      // 3. Loan Metadata (2 columns, inspired by reference PDF)
      let metaY = 86;
      const leftLabelX = margin;
      const leftValueX = margin + 92;
      const rightLabelX = margin + 295;
      const rightValueX = margin + 390;

      const drawMetaPair = (
        y: number,
        lLabel: string,
        lVal: string,
        rLabel: string,
        rVal: string,
      ) => {
        doc
          .fillColor('#0F172A')
          .font('Helvetica-Bold')
          .fontSize(8)
          .text(lLabel, leftLabelX, y, { width: 88 });
        doc.font('Helvetica').text(lVal, leftValueX, y, { width: 195 });
        doc.font('Helvetica-Bold').text(rLabel, rightLabelX, y, { width: 92 });
        doc.font('Helvetica').text(rVal, rightValueX, y, { width: 145 });
      };

      const fmtMoney = (v: number) =>
        v.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });

      drawMetaPair(
        metaY,
        'Cliente',
        payload.clientName || 'Simulación de Crédito',
        'Sistema',
        payload.methodLabel,
      );
      metaY += 13;
      drawMetaPair(metaY, 'Producto', payload.productName, 'Moneda', 'DÓLARES');
      metaY += 13;
      drawMetaPair(
        metaY,
        'Frecuencia',
        payload.frequencyLabel,
        'Monto',
        `$${fmtMoney(payload.principalAmount)}`,
      );
      metaY += 13;
      drawMetaPair(
        metaY,
        payload.isSimulation ? 'Referencia' : 'Cuenta / Préstamo',
        payload.accountOrLoanNumber,
        'Tasa Anual',
        `${payload.annualInterestRate.toFixed(2)}%`,
      );
      metaY += 13;
      drawMetaPair(
        metaY,
        'Cuotas',
        String(payload.termCount),
        'Fecha Impresión',
        printDate,
      );
      metaY += 13;
      drawMetaPair(
        metaY,
        'Fecha vencimiento',
        payload.maturityDate,
        'Primer Vencimiento',
        payload.firstPaymentDate,
      );

      // 4. Table Title
      let tableY = metaY + 22;
      doc
        .fillColor('#0F172A')
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text('TABLA DE AMORTIZACIÓN', margin, tableY, {
          width: contentWidth,
          align: 'center',
        });
      tableY += 15;

      // Columns totaling 535.28pt (compact 7-col layout for simulation, full 11-col for active loans)
      const cols = payload.isSimulation
        ? [
            {
              header: 'No Cuota',
              key: 'installmentNumber',
              w: 50,
              align: 'center' as const,
            },
            {
              header: 'Fecha Vcto.',
              key: 'dueDate',
              w: 72,
              align: 'center' as const,
            },
            {
              header: 'Capital',
              key: 'principalAmount',
              w: 70,
              align: 'right' as const,
            },
            {
              header: 'Interés',
              key: 'interestAmount',
              w: 66,
              align: 'right' as const,
            },
            {
              header: 'AHPRO',
              key: 'programmedSavingsAmount',
              w: 60,
              align: 'right' as const,
            },
            {
              header: 'Cuota Var.',
              key: 'variableAmount',
              w: 66,
              align: 'right' as const,
            },
            {
              header: 'Valor Cuota',
              key: 'totalAmount',
              w: 72,
              align: 'right' as const,
            },
            {
              header: 'Saldo Capital',
              key: 'remainingBalance',
              w: 79.28,
              align: 'right' as const,
            },
          ]
        : [
            {
              header: 'No',
              key: 'installmentNumber',
              w: 22,
              align: 'center' as const,
            },
            { header: 'Estado', key: 'status', w: 60, align: 'center' as const },
            { header: 'Días', key: 'days', w: 26, align: 'center' as const },
            {
              header: 'Capital',
              key: 'principalAmount',
              w: 52,
              align: 'right' as const,
            },
            {
              header: 'Interés',
              key: 'interestAmount',
              w: 48,
              align: 'right' as const,
            },
            {
              header: 'AHPRO',
              key: 'programmedSavingsAmount',
              w: 42,
              align: 'right' as const,
            },
            {
              header: 'C. Var.',
              key: 'variableAmount',
              w: 44,
              align: 'right' as const,
            },
            {
              header: 'Mora',
              key: 'lateFeeAmount',
              w: 40,
              align: 'right' as const,
            },
            {
              header: 'Valor',
              key: 'totalAmount',
              w: 54,
              align: 'right' as const,
            },
            {
              header: 'Saldo Capital',
              key: 'remainingBalance',
              w: 68,
              align: 'right' as const,
            },
            {
              header: 'Fecha Pago',
              key: 'dueDate',
              w: 79.28,
              align: 'center' as const,
            },
          ];

      let cx = margin;
      const computedCols = cols.map((c) => {
        const obj = { ...c, x: cx };
        cx += c.w;
        return obj;
      });

      const drawHeader = (y: number) => {
        doc.rect(margin, y, contentWidth, 16).fill('#F1F5F9');
        doc
          .moveTo(margin, y)
          .lineTo(pageWidth - margin, y)
          .lineWidth(0.75)
          .stroke('#334155');
        doc
          .moveTo(margin, y + 16)
          .lineTo(pageWidth - margin, y + 16)
          .lineWidth(0.75)
          .stroke('#334155');

        doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(7.2);
        computedCols.forEach((col) => {
          doc.text(col.header, col.x + 2, y + 4.5, {
            width: col.w - 4,
            align: col.align,
          });
        });
      };

      drawHeader(tableY);
      tableY += 17;

      const rowHeight = 14;
      let sumPrincipal = 0;
      let sumInterest = 0;
      let sumProgrammedSavings = 0;
      let sumVariable = 0;
      let sumLateFee = 0;
      let sumTotal = 0;

      payload.rows.forEach((row, idx) => {
        if (tableY + rowHeight > doc.page.height - 60) {
          doc.addPage();
          tableY = 35;
          drawHeader(tableY);
          tableY += 17;
        }

        if (idx % 2 === 1) {
          doc.rect(margin, tableY, contentWidth, rowHeight).fill('#F8FAFC');
        }

        const ahpro = row.programmedSavingsAmount ?? 0;
        const variable = row.variableAmount ?? 0;
        sumPrincipal += row.principalAmount;
        sumInterest += row.interestAmount;
        sumProgrammedSavings += ahpro;
        sumVariable += variable;
        sumLateFee += row.lateFeeAmount;
        sumTotal += row.totalAmount;

        const values: Record<string, string> = {
          installmentNumber: String(row.installmentNumber),
          status: row.status,
          dueDate: row.dueDate,
          days: String(row.days),
          principalAmount: fmtMoney(row.principalAmount),
          interestAmount: fmtMoney(row.interestAmount),
          programmedSavingsAmount: fmtMoney(ahpro),
          variableAmount: fmtMoney(variable),
          lateFeeAmount: fmtMoney(row.lateFeeAmount),
          totalAmount: fmtMoney(row.totalAmount),
          remainingBalance: fmtMoney(row.remainingBalance),
          paymentDate: row.paymentDate,
        };

        doc.fillColor('#0F172A').font('Helvetica').fontSize(7.2);
        computedCols.forEach((col) => {
          doc.text(values[col.key] ?? '', col.x + 2, tableY + 3.5, {
            width: col.w - 4,
            align: col.align,
          });
        });

        tableY += rowHeight;
      });

      // TOTAL Row
      if (tableY + 20 > doc.page.height - 60) {
        doc.addPage();
        tableY = 35;
      }

      doc
        .moveTo(margin, tableY + 1)
        .lineTo(pageWidth - margin, tableY + 1)
        .lineWidth(0.8)
        .stroke('#334155');
      tableY += 4;

      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(7.5);
      const totalLabelKey = payload.isSimulation ? 'dueDate' : 'status';
      const totalValues: Record<string, string> = {
        [totalLabelKey]: 'TOTAL',
        principalAmount: fmtMoney(sumPrincipal),
        interestAmount: fmtMoney(sumInterest),
        programmedSavingsAmount: fmtMoney(sumProgrammedSavings),
        variableAmount: fmtMoney(sumVariable),
        lateFeeAmount: fmtMoney(sumLateFee),
        totalAmount: fmtMoney(sumTotal),
      };
      computedCols.forEach((col) => {
        const text = totalValues[col.key];
        if (!text) return;
        doc.text(text, col.x + 2, tableY + 2, {
          width: col.w - 4,
          align: col.key === totalLabelKey ? 'center' : 'right',
        });
      });

      tableY += 20;

      // 5. Acceptance & Signature Block (for non-simulation / client loans)
      if (!payload.isSimulation && payload.clientName) {
        if (tableY + 110 > doc.page.height - 40) {
          doc.addPage();
          tableY = 45;
        }

        doc
          .fillColor('#0F172A')
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .text('ACEPTO LA LIQUIDACIÓN Y RECIBÍ CONFORME', margin, tableY, {
            width: contentWidth,
            align: 'center',
          });
        tableY += 13;
        doc
          .font('Helvetica')
          .fontSize(8)
          .text(
            `PRIMER VENCIMIENTO: ${payload.firstPaymentDate}`,
            margin,
            tableY,
            { width: contentWidth, align: 'center' },
          );

        tableY += 48;

        const signers: Array<{
          role: string;
          name: string;
          identification?: string;
        }> = [
          {
            role: 'DEUDOR',
            name: payload.clientName,
            identification: payload.clientIdentification,
          },
          ...(payload.guarantors ?? [])
            .filter((g) => g.fullName?.trim())
            .map((g) => ({
              role: 'GARANTE',
              name: g.fullName.trim(),
              identification: g.identificationNumber?.trim(),
            })),
        ];

        const colOffsets = [margin, margin + contentWidth - 245];
        for (let i = 0; i < signers.length; i += 2) {
          if (i > 0) {
            tableY += 86;
            if (tableY + 42 > doc.page.height - 40) {
              doc.addPage();
              tableY = 75;
            }
          }

          for (let col = 0; col < 2; col++) {
            const signer = signers[i + col];
            if (!signer) continue;
            const x = colOffsets[col];

            doc
              .moveTo(x + 55, tableY)
              .lineTo(x + 235, tableY)
              .lineWidth(0.75)
              .stroke('#334155');

            let sy = tableY + 6;
            doc.font('Helvetica-Bold').fontSize(7.5);
            doc.text('FIRMA', x, sy, { width: 50 });
            doc.text(signer.role, x + 55, sy, { width: 180 });
            sy += 12;
            doc.text('NOMBRE', x, sy, { width: 50 });
            doc
              .font('Helvetica')
              .text(signer.name, x + 55, sy, { width: 190 });
            if (signer.identification) {
              sy += 12;
              doc
                .font('Helvetica-Bold')
                .text('C.I/RUC', x, sy, { width: 50 });
              doc
                .font('Helvetica')
                .text(signer.identification, x + 55, sy, { width: 190 });
            }
          }
        }
      }

      // 6. Footer on all pages
      const range = doc.bufferedPageRange();
      const footerLeft = payload.userName
        ? `${printDate}    Usuario: ${payload.userName}    Sucursal: MATRIZ    Agencia: PRINCIPAL`
        : `${printDate}  |  Siete Colinas - Caja Comunal`;
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        doc
          .fillColor('#64748B')
          .font('Helvetica')
          .fontSize(7)
          .text(footerLeft, margin, doc.page.height - 25, {
            width: contentWidth * 0.75,
            align: 'left',
            lineBreak: false,
          });
        doc.text(
          `Página ${i + 1} de ${range.count}`,
          margin + contentWidth * 0.75,
          doc.page.height - 25,
          { width: contentWidth * 0.25, align: 'right', lineBreak: false },
        );
      }

      doc.end();
    });
  }

  async generatePassbookPdf(passbook: {
    accountNumber: string;
    identificationNumber: string;
    passbookNumber: string;
    clientFullName: string;
    productName: string;
    agency: string;
    pages: Array<{
      pageNumber: number;
      rows: Array<{
        lineNumber: number;
        date: string;
        value: string;
        balance: string;
        transCode: string;
        reference: string;
        isCredit: boolean;
      }>;
    }>;
  }): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        margins: { top: 0, bottom: 0, left: 0, right: 0 },
        size: 'A5',
        layout: 'portrait',
        bufferPages: true,
        info: {
          Title: `Libreta de Ahorros - ${passbook.accountNumber}`,
          Author: 'Siete Colinas - Caja Comunal',
          Creator: 'Siete Colinas Core Financiero',
        },
      });
      const buffers: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const margin = 22;
      const contentWidth = doc.page.width - margin * 2;
      const primaryColor = '#059669';
      const darkHeader = '#0F172A';
      const darkText = '#0F172A';
      const mutedText = '#475569';
      const stripeColor = '#F1F5F9';
      const borderColor = '#059669';

      passbook.pages.forEach((page, pageIdx) => {
        if (pageIdx > 0) doc.addPage();

        let y = margin;

        // 1. Header: Prominent N° LIBRETA box (top-left) + NexoCaja & title (top-right)
        const badgeW = 112;
        const badgeH = 26;
        doc.rect(margin, y + 2, badgeW, badgeH).fill('#F8FAFC');
        doc
          .rect(margin, y + 2, badgeW, badgeH)
          .lineWidth(0.9)
          .stroke(borderColor);
        doc
          .fillColor(mutedText)
          .font('Helvetica-Bold')
          .fontSize(6)
          .text('N° LIBRETA', margin + 6, y + 5, { lineBreak: false });
        doc
          .fillColor(darkText)
          .font('Courier-Bold')
          .fontSize(11)
          .text(passbook.passbookNumber, margin + 6, y + 13, {
            width: badgeW - 12,
            lineBreak: false,
          });

        // Centered Passbook Title between N° LIBRETA box and BrandLogo
        const titleX = margin + badgeW + 4;
        const titleW = contentWidth - badgeW - 148;
        doc
          .fillColor(darkHeader)
          .font('Helvetica-Bold')
          .fontSize(8.2)
          .text('LIBRETA DE AHORROS', titleX, y + 11, {
            width: titleW,
            align: 'center',
            lineBreak: false,
          });

        // Draw Siete Colinas vector mark (3 interlocking arches) left of brand text
        const logoX = margin + contentWidth - 142;
        const logoY = y + 3;
        doc.save();
        doc.lineWidth(5).lineCap('butt').lineJoin('round');
        doc
          .moveTo(logoX + 4, logoY + 14)
          .lineTo(logoX + 10, logoY + 8)
          .quadraticCurveTo(logoX + 16, logoY + 2, logoX + 22, logoY + 8)
          .stroke('#F4435C');
        doc
          .moveTo(logoX + 18, logoY + 8)
          .quadraticCurveTo(logoX + 24, logoY + 2, logoX + 30, logoY + 8)
          .lineTo(logoX + 36, logoY + 14)
          .stroke('#FFCC00');
        doc
          .moveTo(logoX + 12, logoY + 18)
          .lineTo(logoX + 20, logoY + 10)
          .lineTo(logoX + 28, logoY + 18)
          .stroke('#0AC958');
        doc.restore();

        doc
          .fillColor(darkHeader)
          .font('Helvetica-Bold')
          .fontSize(11.5)
          .text('SIETE COLINAS', margin, y + 4, {
            width: contentWidth,
            align: 'right',
            lineBreak: false,
          });
        doc
          .fillColor(mutedText)
          .font('Helvetica')
          .fontSize(7)
          .text('C A J A   C O M U N A L', margin, y + 17, {
            width: contentWidth,
            align: 'right',
            lineBreak: false,
          });

        y += 34;

        // 2. Tagline banner
        doc.rect(margin, y, contentWidth, 15).fill(primaryColor);
        doc
          .fillColor('#FFFFFF')
          .font('Helvetica-Oblique')
          .fontSize(8)
          .text('De nuestra gente para la gente', margin, y + 3.5, {
            width: contentWidth,
            align: 'center',
            lineBreak: false,
          });
        y += 15;

        // 3. Metadata band: Left (SOCIO + C.I.), Right (CUENTA)
        const metaHeight = 30;
        doc.rect(margin, y, contentWidth, metaHeight).fill('#F8FAFC');
        doc
          .rect(margin, y, contentWidth, metaHeight)
          .lineWidth(0.75)
          .stroke(borderColor);

        doc.fontSize(7.5).fillColor(darkText);
        doc.font('Helvetica-Bold').text('SOCIO: ', margin + 6, y + 5, {
          continued: true,
        });
        doc.font('Helvetica').text(passbook.clientFullName, {
          width: contentWidth - 150,
          ellipsis: true,
          lineBreak: false,
        });

        doc.font('Helvetica-Bold').text('C.I.: ', margin + 6, y + 17, {
          continued: true,
        });
        doc.font('Courier').text(passbook.identificationNumber, {
          lineBreak: false,
        });

        doc
          .font('Helvetica-Bold')
          .text('CUENTA: ', margin + contentWidth - 135, y + 11, {
            width: 42,
            align: 'right',
            lineBreak: false,
          });
        doc
          .font('Courier-Bold')
          .text(passbook.accountNumber, margin + contentWidth - 92, y + 11, {
            width: 86,
            align: 'right',
            lineBreak: false,
          });

        y += metaHeight + 6;

        // 4. Table Header (30-row ruled grid)
        const colWidths = {
          num: 22,
          date: 68,
          value: 74,
          balance: 78,
          trans: 50,
          ref: contentWidth - (22 + 68 + 74 + 78 + 50),
        };
        const headerH = 16;
        const rowH = 13.3;

        doc.rect(margin, y, contentWidth, headerH).fill(darkHeader);
        doc
          .rect(margin, y, contentWidth, headerH + rowH * 30)
          .lineWidth(0.8)
          .stroke(borderColor);

        const colX = {
          num: margin,
          date: margin + colWidths.num,
          value: margin + colWidths.num + colWidths.date,
          balance: margin + colWidths.num + colWidths.date + colWidths.value,
          trans:
            margin +
            colWidths.num +
            colWidths.date +
            colWidths.value +
            colWidths.balance,
          ref:
            margin +
            colWidths.num +
            colWidths.date +
            colWidths.value +
            colWidths.balance +
            colWidths.trans,
        };

        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.2);
        doc.text('#', colX.num + 3, y + 4.5, {
          width: colWidths.num - 4,
          align: 'center',
          lineBreak: false,
        });
        doc.text('FECHA', colX.date + 4, y + 4.5, {
          width: colWidths.date - 8,
          align: 'left',
          lineBreak: false,
        });
        doc.text('VALOR', colX.value + 4, y + 4.5, {
          width: colWidths.value - 8,
          align: 'right',
          lineBreak: false,
        });
        doc.text('SALDO', colX.balance + 4, y + 4.5, {
          width: colWidths.balance - 8,
          align: 'right',
          lineBreak: false,
        });
        doc.text('TRANS.', colX.trans + 2, y + 4.5, {
          width: colWidths.trans - 4,
          align: 'center',
          lineBreak: false,
        });
        doc.text('REF.', colX.ref + 3, y + 4.5, {
          width: colWidths.ref - 6,
          align: 'center',
          lineBreak: false,
        });

        y += headerH;

        // 5. Exactly 30 rows
        page.rows.forEach((row, idx) => {
          if (idx % 2 === 1) {
            doc.rect(margin + 0.5, y, contentWidth - 1, rowH).fill(stripeColor);
          }

          doc.fillColor(mutedText).font('Helvetica').fontSize(6.5);
          doc.text(`${row.lineNumber}.`, colX.num + 1, y + 3.8, {
            width: colWidths.num - 2,
            align: 'center',
            lineBreak: false,
          });

          if (row.date) {
            doc.fillColor(darkText).font('Courier').fontSize(7.1);
            doc.text(row.date, colX.date + 4, y + 3.8, {
              width: colWidths.date - 6,
              align: 'left',
              lineBreak: false,
            });
            doc
              .fillColor(row.isCredit ? '#059669' : '#BE123C')
              .text(row.value, colX.value + 2, y + 3.8, {
                width: colWidths.value - 6,
                align: 'right',
                lineBreak: false,
              });
            doc
              .fillColor(darkText)
              .text(row.balance, colX.balance + 2, y + 3.8, {
                width: colWidths.balance - 6,
                align: 'right',
                lineBreak: false,
              });
            doc.text(row.transCode, colX.trans + 1, y + 3.8, {
              width: colWidths.trans - 2,
              align: 'center',
              lineBreak: false,
            });
            doc.fontSize(6.3).text(row.reference, colX.ref + 2, y + 4, {
              width: colWidths.ref - 4,
              align: 'center',
              lineBreak: false,
            });
          }

          y += rowH;
        });

        // 6. Footer banner (comfortably inside A5 height: ~565pt < 595.28pt)
        const footerY = y + 8;
        doc.rect(margin, footerY, contentWidth, 24).fill(primaryColor);
        doc
          .fillColor('#FFFFFF')
          .font('Helvetica-Bold')
          .fontSize(6.2)
          .text(
            `${passbook.productName.toUpperCase()}  •  AGENCIA ${(passbook.agency || 'MATRIZ').toUpperCase()}  •  PÁGINA ${page.pageNumber} DE ${passbook.pages.length}`,
            margin + 4,
            footerY + 5,
            { width: contentWidth - 8, align: 'center', lineBreak: false },
          );
        doc
          .font('Helvetica')
          .fontSize(6)
          .text(
            'SÍRVASE VERIFICAR QUE LAS TRANSACCIONES ESTÉN CORRECTAS.',
            margin + 4,
            footerY + 14,
            { width: contentWidth - 8, align: 'center', lineBreak: false },
          );
      });

      doc.end();
    });
  }
}
