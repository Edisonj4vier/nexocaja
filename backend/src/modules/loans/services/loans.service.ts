import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AmortizationMethod, LoanFrequency } from '@prisma/client';
import type { Response } from 'express';
import { PrismaService } from '../../../prisma/prisma.service';
import { ExportColumn, ExportService } from '../../export/export.service';
import { SimulateLoanDto } from '../dto/simulate-loan.dto';
import { AmortizationResult, AmortizationService } from './amortization.service';

@Injectable()
export class LoansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly amortizationService: AmortizationService,
    private readonly exportService: ExportService,
  ) {}

  async simulate(dto: SimulateLoanDto) {
    let productName: string | undefined;

    if (dto.productId) {
      const product = await this.prisma.loanProduct.findUnique({
        where: { id: dto.productId },
      });
      if (!product) {
        throw new NotFoundException('Producto de crédito no encontrado.');
      }
      productName = product.name;

      const minAmt = Number(product.minAmount);
      const maxAmt = Number(product.maxAmount);
      if (dto.principalAmount < minAmt || dto.principalAmount > maxAmt) {
        throw new BadRequestException(
          `El monto para ${product.name} debe estar entre $${minAmt.toFixed(2)} y $${maxAmt.toFixed(2)}.`,
        );
      }
    }

    const method = dto.amortizationMethod ?? AmortizationMethod.FRENCH;
    const frequency = dto.frequency ?? LoanFrequency.MONTHLY;
    const firstPaymentDate = dto.firstPaymentDate
      ? new Date(dto.firstPaymentDate)
      : undefined;

    const primary = this.amortizationService.calculateSchedule({
      principalAmount: dto.principalAmount,
      termCount: dto.termCount,
      annualInterestRate: dto.interestRate,
      method,
      frequency,
      firstPaymentDate,
    });

    let comparison: AmortizationResult | undefined;
    if (dto.includeComparison) {
      const otherMethod =
        method === AmortizationMethod.FRENCH
          ? AmortizationMethod.GERMAN
          : AmortizationMethod.FRENCH;

      comparison = this.amortizationService.calculateSchedule({
        principalAmount: dto.principalAmount,
        termCount: dto.termCount,
        annualInterestRate: dto.interestRate,
        method: otherMethod,
        frequency,
        firstPaymentDate,
      });
    }

    return {
      productName,
      ...primary,
      comparison,
    };
  }

  async exportSimulation(
    dto: SimulateLoanDto,
    format: 'pdf' | 'xlsx',
    res: Response,
  ) {
    const result = await this.simulate({ ...dto, includeComparison: false });
    const methodLabel =
      result.summary.method === AmortizationMethod.FRENCH
        ? 'Sistema Francés (Cuota Fija)'
        : 'Sistema Alemán (Capital Fijo)';

    const columns: ExportColumn[] = [
      { header: 'N° Cuota', key: 'installmentNumber', align: 'center', width: 10 },
      { header: 'Fecha Vencimiento', key: 'dueDate', align: 'center', width: 18 },
      { header: 'Capital ($)', key: 'principalAmount', align: 'right', width: 15 },
      { header: 'Interés ($)', key: 'interestAmount', align: 'right', width: 15 },
      { header: 'Cuota Total ($)', key: 'totalAmount', align: 'right', width: 16 },
      { header: 'Saldo Capital ($)', key: 'remainingBalance', align: 'right', width: 18 },
    ];

    const rows = result.schedule.map((item) => ({
      installmentNumber: item.installmentNumber,
      dueDate: item.dueDate,
      principalAmount: item.principalAmount.toFixed(2),
      interestAmount: item.interestAmount.toFixed(2),
      totalAmount: item.totalAmount.toFixed(2),
      remainingBalance: item.remainingBalance.toFixed(2),
    }));

    const title = `Simulación de Crédito - ${methodLabel} ($${result.summary.principalAmount.toFixed(2)} a ${result.summary.termCount} cuotas, ${result.summary.annualInterestRate}%)`;

    if (format === 'xlsx') {
      const buffer = await this.exportService.generateExcel(
        columns,
        rows,
        'Tabla de Amortización',
      );
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="simulacion-amortizacion.xlsx"',
      );
      return res.send(buffer);
    }

    const buffer = await this.exportService.generatePdf(title, columns, rows);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="simulacion-amortizacion.pdf"',
    );
    return res.send(buffer);
  }
}
