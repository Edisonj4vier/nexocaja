import { AmortizationMethod, LoanFrequency } from '@prisma/client';
import { AmortizationService } from './amortization.service';

describe('AmortizationService', () => {
  let service: AmortizationService;

  beforeEach(() => {
    service = new AmortizationService();
  });

  it('should compute French amortization schedule with fixed installments and zero final balance', () => {
    const result = service.calculateSchedule({
      principalAmount: 1000,
      termCount: 12,
      annualInterestRate: 12,
      method: AmortizationMethod.FRENCH,
      frequency: LoanFrequency.MONTHLY,
      firstPaymentDate: new Date('2026-02-01'),
    });

    expect(result.schedule).toHaveLength(12);
    expect(result.summary.firstInstallmentAmount).toBeCloseTo(88.85, 2);
    expect(result.schedule[11].remainingBalance).toBe(0);

    const sumPrincipal = result.schedule.reduce((acc, row) => acc + row.principalAmount, 0);
    expect(sumPrincipal).toBeCloseTo(1000, 2);
  });

  it('should compute German amortization schedule with decreasing installments and zero final balance', () => {
    const result = service.calculateSchedule({
      principalAmount: 1200,
      termCount: 12,
      annualInterestRate: 12,
      method: AmortizationMethod.GERMAN,
      frequency: LoanFrequency.MONTHLY,
      firstPaymentDate: new Date('2026-02-01'),
    });

    expect(result.schedule).toHaveLength(12);
    expect(result.schedule[0].principalAmount).toBe(100);
    expect(result.schedule[0].interestAmount).toBe(12);
    expect(result.schedule[0].totalAmount).toBe(112);

    expect(result.schedule[11].totalAmount).toBe(101);
    expect(result.schedule[11].remainingBalance).toBe(0);

    expect(result.summary.firstInstallmentAmount).toBeGreaterThan(
      result.summary.lastInstallmentAmount,
    );
  });

  it('should handle 0% interest rate cleanly', () => {
    const result = service.calculateSchedule({
      principalAmount: 600,
      termCount: 6,
      annualInterestRate: 0,
      method: AmortizationMethod.FRENCH,
      frequency: LoanFrequency.MONTHLY,
      firstPaymentDate: new Date('2026-02-01'),
    });

    expect(result.summary.totalInterest).toBe(0);
    expect(result.summary.totalPayable).toBe(600);
    expect(result.schedule[0].totalAmount).toBe(100);
    expect(result.schedule[5].remainingBalance).toBe(0);
  });

  it('should result in lower total interest for German method compared to French method', () => {
    const french = service.calculateSchedule({
      principalAmount: 5000,
      termCount: 24,
      annualInterestRate: 16,
      method: AmortizationMethod.FRENCH,
      frequency: LoanFrequency.MONTHLY,
    });

    const german = service.calculateSchedule({
      principalAmount: 5000,
      termCount: 24,
      annualInterestRate: 16,
      method: AmortizationMethod.GERMAN,
      frequency: LoanFrequency.MONTHLY,
    });

    expect(german.summary.totalInterest).toBeLessThan(french.summary.totalInterest);
  });
});
