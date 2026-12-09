import { Injectable } from '@nestjs/common';
import { AmortizationMethod, LoanFrequency, Prisma } from '@prisma/client';

export interface AmortizationInput {
  principalAmount: number;
  termCount: number;
  annualInterestRate: number;
  method: AmortizationMethod;
  frequency: LoanFrequency;
  firstPaymentDate?: Date;
}

export interface AmortizationInstallmentItem {
  installmentNumber: number;
  dueDate: string;
  principalAmount: number;
  interestAmount: number;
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

@Injectable()
export class AmortizationService {
  /**
   * Computes a full amortization schedule using Prisma.Decimal for financial precision.
   * Adjusts the final installment principal so remainingBalance ends at exact 0.00.
   */
  calculateSchedule(input: AmortizationInput): AmortizationResult {
    const principal = new Prisma.Decimal(input.principalAmount);
    const n = input.termCount;
    const periodsPerYear = PERIODS_PER_YEAR[input.frequency] ?? 12;
    const periodicRate = new Prisma.Decimal(input.annualInterestRate)
      .div(100)
      .div(periodsPerYear);

    const startDate = input.firstPaymentDate
      ? new Date(input.firstPaymentDate)
      : this.addPeriod(new Date(), input.frequency, 1);

    const schedule: AmortizationInstallmentItem[] = [];
    let balance = principal;
    let totalInterestAcc = new Prisma.Decimal(0);
    let totalPayableAcc = new Prisma.Decimal(0);

    if (input.method === AmortizationMethod.FRENCH) {
      const fixedInstallment = this.computeFrenchInstallment(principal, periodicRate, n);

      for (let k = 1; k <= n; k++) {
        const interest = balance.mul(periodicRate).toDecimalPlaces(2);
        let principalPart: Prisma.Decimal;
        let totalPart: Prisma.Decimal;

        if (k === n) {
          principalPart = balance.toDecimalPlaces(2);
          totalPart = principalPart.plus(interest).toDecimalPlaces(2);
        } else {
          principalPart = fixedInstallment.minus(interest).toDecimalPlaces(2);
          if (principalPart.gt(balance)) {
            principalPart = balance.toDecimalPlaces(2);
          }
          totalPart = principalPart.plus(interest).toDecimalPlaces(2);
        }

        balance = balance.minus(principalPart).toDecimalPlaces(2);
        if (balance.lt(0)) balance = new Prisma.Decimal(0);

        totalInterestAcc = totalInterestAcc.plus(interest);
        totalPayableAcc = totalPayableAcc.plus(totalPart);

        schedule.push({
          installmentNumber: k,
          dueDate: this.formatDate(this.addPeriod(startDate, input.frequency, k - 1)),
          principalAmount: principalPart.toNumber(),
          interestAmount: interest.toNumber(),
          totalAmount: totalPart.toNumber(),
          remainingBalance: balance.toNumber(),
        });
      }
    } else {
      // GERMAN (Fixed Principal / Decreasing Installment)
      const basePrincipal = principal.div(n).toDecimalPlaces(2);

      for (let k = 1; k <= n; k++) {
        const interest = balance.mul(periodicRate).toDecimalPlaces(2);
        const principalPart =
          k === n ? balance.toDecimalPlaces(2) : basePrincipal;
        const totalPart = principalPart.plus(interest).toDecimalPlaces(2);

        balance = balance.minus(principalPart).toDecimalPlaces(2);
        if (balance.lt(0)) balance = new Prisma.Decimal(0);

        totalInterestAcc = totalInterestAcc.plus(interest);
        totalPayableAcc = totalPayableAcc.plus(totalPart);

        schedule.push({
          installmentNumber: k,
          dueDate: this.formatDate(this.addPeriod(startDate, input.frequency, k - 1)),
          principalAmount: principalPart.toNumber(),
          interestAmount: interest.toNumber(),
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
        periodicInterestRate: periodicRate.mul(100).toDecimalPlaces(4).toNumber(),
        method: input.method,
        frequency: input.frequency,
        firstInstallmentAmount: schedule[0]?.totalAmount ?? 0,
        lastInstallmentAmount: schedule[schedule.length - 1]?.totalAmount ?? 0,
        totalInterest: totalInterestAcc.toDecimalPlaces(2).toNumber(),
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

  private addPeriod(baseDate: Date, frequency: LoanFrequency, steps: number): Date {
    const date = new Date(baseDate.getTime());
    if (steps === 0) return date;

    switch (frequency) {
      case LoanFrequency.MONTHLY:
        date.setMonth(date.getMonth() + steps);
        break;
      case LoanFrequency.BIWEEKLY:
        date.setDate(date.getDate() + steps * 15);
        break;
      case LoanFrequency.WEEKLY:
        date.setDate(date.getDate() + steps * 7);
        break;
    }
    return date;
  }

  private formatDate(date: Date): string {
    return date.toISOString().split('T')[0];
  }
}
