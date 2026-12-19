import { Injectable } from '@nestjs/common';
import { AmortizationMethod, LoanFrequency, Prisma } from '@prisma/client';

export interface AmortizationInput {
  principalAmount: number;
  termCount: number;
  annualInterestRate: number;
  method: AmortizationMethod;
  frequency: LoanFrequency;
  firstPaymentDate?: Date;
  disbursementDate?: Date;
  programmedSavingsAmount?: number;
}

export interface AmortizationInstallmentItem {
  installmentNumber: number;
  dueDate: string;
  days: number;
  principalAmount: number;
  interestAmount: number;
  programmedSavingsAmount: number;
  totalAmount: number;
  remainingBalance: number;
}

export interface AmortizationSummary {
  principalAmount: number;
  termCount: number;
  annualInterestRate: number;
  periodicInterestRate: number;
  method: AmortizationMethod;
  frequency: LoanFrequency;
  firstInstallmentAmount: number;
  lastInstallmentAmount: number;
  totalInterest: number;
  totalProgrammedSavings: number;
  totalPayable: number;
}

export interface AmortizationResult {
  summary: AmortizationSummary;
  schedule: AmortizationInstallmentItem[];
}

const PERIODS_PER_YEAR: Record<LoanFrequency, number> = {
  [LoanFrequency.MONTHLY]: 12,
  [LoanFrequency.BIWEEKLY]: 24,
  [LoanFrequency.WEEKLY]: 52,
};

const DAYS_PER_YEAR_COMMERCIAL = 360;
const MS_PER_DAY = 1000 * 60 * 60 * 24;

@Injectable()
export class AmortizationService {
  /**
   * Computes a full amortization schedule using Prisma.Decimal for financial precision.
   * Interest is calculated using actual calendar days between installments over a 360-day year.
   * Adjusts the final installment principal so remainingBalance ends at exact 0.00.
   */
  calculateSchedule(input: AmortizationInput): AmortizationResult {
    const principal = new Prisma.Decimal(input.principalAmount);
    const n = input.termCount;
    const periodsPerYear = PERIODS_PER_YEAR[input.frequency] ?? 12;
    const annualRateDecimal = new Prisma.Decimal(input.annualInterestRate).div(
      100,
    );
    const periodicRate = annualRateDecimal.div(periodsPerYear);
    const dailyRate = annualRateDecimal.div(DAYS_PER_YEAR_COMMERCIAL);

    const today = this.toUtcMidnight(new Date());
    const startDate = input.firstPaymentDate
      ? this.toUtcMidnight(new Date(input.firstPaymentDate))
      : this.addPeriod(
          input.disbursementDate
            ? this.toUtcMidnight(new Date(input.disbursementDate))
            : today,
          input.frequency,
          1,
        );

    let prevDate: Date;
    if (input.disbursementDate) {
      prevDate = this.toUtcMidnight(new Date(input.disbursementDate));
    } else if (input.firstPaymentDate) {
      prevDate =
        startDate > today
          ? today
          : this.addPeriod(startDate, input.frequency, -1);
    } else {
      prevDate = today;
    }

    const schedule: AmortizationInstallmentItem[] = [];
    let balance = principal;
    let totalInterestAcc = new Prisma.Decimal(0);
    let totalProgrammedSavingsAcc = new Prisma.Decimal(0);
    let totalPayableAcc = new Prisma.Decimal(0);
    const programmedSavings = new Prisma.Decimal(
      Math.max(0, input.programmedSavingsAmount ?? 0),
    ).toDecimalPlaces(2);

    if (input.method === AmortizationMethod.FRENCH) {
      const fixedInstallment = this.computeFrenchInstallment(
        principal,
        periodicRate,
        n,
      );

      for (let k = 1; k <= n; k++) {
        const dueDate = this.addPeriod(startDate, input.frequency, k - 1);
        const days = this.diffDays(prevDate, dueDate);
        const interest = balance.mul(dailyRate).mul(days).toDecimalPlaces(2);
        let principalPart: Prisma.Decimal;
        let totalPart: Prisma.Decimal;

        if (k === n) {
          principalPart = balance.toDecimalPlaces(2);
          totalPart = principalPart
            .plus(interest)
            .plus(programmedSavings)
            .toDecimalPlaces(2);
        } else {
          principalPart = fixedInstallment.minus(interest).toDecimalPlaces(2);
          if (principalPart.lt(0)) {
            principalPart = new Prisma.Decimal(0);
          } else if (principalPart.gt(balance)) {
            principalPart = balance.toDecimalPlaces(2);
          }
          totalPart = principalPart
            .plus(interest)
            .plus(programmedSavings)
            .toDecimalPlaces(2);
        }

        balance = balance.minus(principalPart).toDecimalPlaces(2);
        if (balance.lt(0)) balance = new Prisma.Decimal(0);

        totalInterestAcc = totalInterestAcc.plus(interest);
        totalProgrammedSavingsAcc =
          totalProgrammedSavingsAcc.plus(programmedSavings);
        totalPayableAcc = totalPayableAcc.plus(totalPart);
        prevDate = dueDate;

        schedule.push({
          installmentNumber: k,
          dueDate: this.formatDate(dueDate),
          days,
          principalAmount: principalPart.toNumber(),
          interestAmount: interest.toNumber(),
          programmedSavingsAmount: programmedSavings.toNumber(),
          totalAmount: totalPart.toNumber(),
          remainingBalance: balance.toNumber(),
        });
      }
    } else {
      // GERMAN (Fixed Principal / Decreasing Installment)
      const basePrincipal = principal.div(n).toDecimalPlaces(2);

      for (let k = 1; k <= n; k++) {
        const dueDate = this.addPeriod(startDate, input.frequency, k - 1);
        const days = this.diffDays(prevDate, dueDate);
        const interest = balance.mul(dailyRate).mul(days).toDecimalPlaces(2);
        const principalPart =
          k === n ? balance.toDecimalPlaces(2) : basePrincipal;
        const totalPart = principalPart
          .plus(interest)
          .plus(programmedSavings)
          .toDecimalPlaces(2);

        balance = balance.minus(principalPart).toDecimalPlaces(2);
        if (balance.lt(0)) balance = new Prisma.Decimal(0);

        totalInterestAcc = totalInterestAcc.plus(interest);
        totalProgrammedSavingsAcc =
          totalProgrammedSavingsAcc.plus(programmedSavings);
        totalPayableAcc = totalPayableAcc.plus(totalPart);
        prevDate = dueDate;

        schedule.push({
          installmentNumber: k,
          dueDate: this.formatDate(dueDate),
          days,
          principalAmount: principalPart.toNumber(),
          interestAmount: interest.toNumber(),
          programmedSavingsAmount: programmedSavings.toNumber(),
          totalAmount: totalPart.toNumber(),
          remainingBalance: balance.toNumber(),
        });
      }
    }

    return {
      summary: {
        principalAmount: principal.toDecimalPlaces(2).toNumber(),
        termCount: n,
        annualInterestRate: Number(input.annualInterestRate),
        periodicInterestRate: periodicRate
          .mul(100)
          .toDecimalPlaces(4)
          .toNumber(),
        method: input.method,
        frequency: input.frequency,
        firstInstallmentAmount: schedule[0]?.totalAmount ?? 0,
        lastInstallmentAmount: schedule[schedule.length - 1]?.totalAmount ?? 0,
        totalInterest: totalInterestAcc.toDecimalPlaces(2).toNumber(),
        totalProgrammedSavings: totalProgrammedSavingsAcc
          .toDecimalPlaces(2)
          .toNumber(),
        totalPayable: totalPayableAcc.toDecimalPlaces(2).toNumber(),
      },
      schedule,
    };
  }

  private computeFrenchInstallment(
    principal: Prisma.Decimal,
    periodicRate: Prisma.Decimal,
    n: number,
  ): Prisma.Decimal {
    if (periodicRate.equals(0)) {
      return principal.div(n).toDecimalPlaces(2);
    }
    const onePlusI = new Prisma.Decimal(1).plus(periodicRate);
    const factor = onePlusI.pow(n);
    const numerator = principal.mul(periodicRate).mul(factor);
    const denominator = factor.minus(1);
    return numerator.div(denominator).toDecimalPlaces(2);
  }

  private addPeriod(
    baseDate: Date,
    frequency: LoanFrequency,
    steps: number,
  ): Date {
    const date = new Date(baseDate.getTime());
    if (steps === 0) return date;

    switch (frequency) {
      case LoanFrequency.MONTHLY:
        date.setUTCMonth(date.getUTCMonth() + steps);
        break;
      case LoanFrequency.BIWEEKLY:
        date.setUTCDate(date.getUTCDate() + steps * 15);
        break;
      case LoanFrequency.WEEKLY:
        date.setUTCDate(date.getUTCDate() + steps * 7);
        break;
    }
    return date;
  }

  private toUtcMidnight(date: Date): Date {
    return new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
    );
  }

  private diffDays(from: Date, to: Date): number {
    return Math.max(
      0,
      Math.round((to.getTime() - from.getTime()) / MS_PER_DAY),
    );
  }

  private formatDate(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  /**
   * Computes accrued late fee (mora) on overdue principal after grace days,
   * following Ecuadorian SEPS/BCE cooperative rules:
   * - Calculated exclusively on overdue principal (no interest-on-interest).
   * - Commercial 360-day year basis.
   * - Tiered surcharge factor by days past due:
   *   1-15 days: +5% (1.05x), 16-30 days: +7% (1.07x),
   *   31-60 days: +9% (1.09x), >60 days: +10% (1.10x).
   */
  calculateLateFee(params: {
    pendingPrincipal: number;
    dueDate: Date;
    graceDays: number;
    annualLateFeeRate: number;
    asOfDate?: Date;
  }): { daysPastDue: number; lateFee: number } {
    const asOf = this.toUtcMidnight(params.asOfDate ?? new Date());
    const dueWithGrace = this.toUtcMidnight(params.dueDate);
    dueWithGrace.setUTCDate(dueWithGrace.getUTCDate() + params.graceDays);

    const diffDays = Math.round(
      (asOf.getTime() - dueWithGrace.getTime()) / MS_PER_DAY,
    );

    if (
      diffDays <= 0 ||
      params.pendingPrincipal <= 0 ||
      params.annualLateFeeRate <= 0
    ) {
      return { daysPastDue: Math.max(0, diffDays), lateFee: 0 };
    }

    const surchargeFactor = this.getLateFeeSurchargeFactor(diffDays);
    const effectiveAnnualRate = new Prisma.Decimal(
      params.annualLateFeeRate,
    ).mul(surchargeFactor);

    const fee = new Prisma.Decimal(params.pendingPrincipal)
      .mul(effectiveAnnualRate)
      .div(100)
      .div(DAYS_PER_YEAR_COMMERCIAL)
      .mul(diffDays)
      .toDecimalPlaces(2);

    return {
      daysPastDue: diffDays,
      lateFee: fee.toNumber(),
    };
  }

  private getLateFeeSurchargeFactor(daysPastDue: number): number {
    if (daysPastDue <= 15) return 1.05;
    if (daysPastDue <= 30) return 1.07;
    if (daysPastDue <= 60) return 1.09;
    return 1.1;
  }
}
