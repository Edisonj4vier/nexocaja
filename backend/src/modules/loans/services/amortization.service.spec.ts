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

    const sumPrincipal = result.schedule.reduce(
      (acc, row) => acc + row.principalAmount,
      0,
    );
    expect(sumPrincipal).toBeCloseTo(1000, 2);
  });

  it('should compute German amortization schedule with decreasing installments and zero final balance', () => {
    const result = service.calculateSchedule({
      principalAmount: 1200,
      termCount: 12,
      annualInterestRate: 12,
      method: AmortizationMethod.GERMAN,
      frequency: LoanFrequency.MONTHLY,
      disbursementDate: new Date('2026-01-01'),
      firstPaymentDate: new Date('2026-02-01'),
    });

    expect(result.schedule).toHaveLength(12);
    expect(result.schedule[0].days).toBe(31);
    expect(result.schedule[0].principalAmount).toBe(100);
    expect(result.schedule[0].interestAmount).toBe(12.4);
    expect(result.schedule[0].totalAmount).toBe(112.4);

    expect(result.schedule[11].days).toBe(31);
    expect(result.schedule[11].interestAmount).toBe(1.03);
    expect(result.schedule[11].totalAmount).toBe(101.03);
    expect(result.schedule[11].remainingBalance).toBe(0);

    expect(result.summary.firstInstallmentAmount).toBeGreaterThan(
      result.summary.lastInstallmentAmount,
    );
  });

  it('should match real-days 360-base German schedule from TABLA_AMORTIZACION_13000117', () => {
    const result = service.calculateSchedule({
      principalAmount: 5000,
      termCount: 12,
      annualInterestRate: 15,
      method: AmortizationMethod.GERMAN,
      frequency: LoanFrequency.MONTHLY,
      disbursementDate: new Date('2025-12-09'),
      firstPaymentDate: new Date('2026-01-07'),
    });

    const expected = [
      { days: 29, principal: 416.67, interest: 60.42, balance: 4583.33 },
      { days: 31, principal: 416.67, interest: 59.2, balance: 4166.66 },
      { days: 28, principal: 416.67, interest: 48.61, balance: 3749.99 },
      { days: 31, principal: 416.67, interest: 48.44, balance: 3333.32 },
      { days: 30, principal: 416.67, interest: 41.67, balance: 2916.65 },
      { days: 31, principal: 416.67, interest: 37.67, balance: 2499.98 },
      { days: 30, principal: 416.67, interest: 31.25, balance: 2083.31 },
      { days: 31, principal: 416.67, interest: 26.91, balance: 1666.64 },
      { days: 31, principal: 416.67, interest: 21.53, balance: 1249.97 },
      { days: 30, principal: 416.67, interest: 15.62, balance: 833.3 },
      { days: 31, principal: 416.67, interest: 10.76, balance: 416.63 },
      { days: 30, principal: 416.63, interest: 5.21, balance: 0 },
    ];

    expect(result.schedule).toHaveLength(12);
    expected.forEach((row, idx) => {
      expect(result.schedule[idx].days).toBe(row.days);
      expect(result.schedule[idx].principalAmount).toBe(row.principal);
      expect(result.schedule[idx].interestAmount).toBe(row.interest);
      expect(result.schedule[idx].remainingBalance).toBe(row.balance);
    });
    expect(result.summary.totalInterest).toBe(407.29);
    expect(result.summary.totalPayable).toBe(5407.29);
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

    expect(german.summary.totalInterest).toBeLessThan(
      french.summary.totalInterest,
    );
  });

  it('adds fixed programmed savings per installment without altering principal or interest', () => {
    const result = service.calculateSchedule({
      principalAmount: 5000,
      termCount: 12,
      annualInterestRate: 15,
      method: AmortizationMethod.GERMAN,
      frequency: LoanFrequency.MONTHLY,
      disbursementDate: new Date('2025-12-09'),
      firstPaymentDate: new Date('2026-01-07'),
      programmedSavingsAmount: 1,
    });

    expect(result.schedule[0].programmedSavingsAmount).toBe(1);
    expect(result.schedule[0].totalAmount).toBe(478.09); // 416.67 + 60.42 + 1.00
    expect(result.summary.totalInterest).toBe(407.29);
    expect(result.summary.totalProgrammedSavings).toBe(12);
    expect(result.summary.totalPayable).toBe(5419.29);
  });

  describe('calculateLateFee (SEPS/BCE Ecuador 360-day tiered surcharge)', () => {
    it('returns 0 within grace period', () => {
      const res = service.calculateLateFee({
        pendingPrincipal: 1000,
        dueDate: new Date('2026-01-10'),
        graceDays: 3,
        annualLateFeeRate: 15,
        asOfDate: new Date('2026-01-13'),
      });
      expect(res.daysPastDue).toBe(0);
      expect(res.lateFee).toBe(0);
    });

    it('applies +5% surcharge for 1-15 days past due on 360-day basis', () => {
      // 1000 * (15 * 1.05 / 100) * 10 / 360 = 4.375 -> 4.38
      const res = service.calculateLateFee({
        pendingPrincipal: 1000,
        dueDate: new Date('2026-01-01'),
        graceDays: 0,
        annualLateFeeRate: 15,
        asOfDate: new Date('2026-01-11'),
      });
      expect(res.daysPastDue).toBe(10);
      expect(res.lateFee).toBe(4.38);
    });

    it('applies +7% (16-30d), +9% (31-60d), and +10% (>60d) surcharges', () => {
      // 20 days: 1000 * (15 * 1.07 / 100) * 20 / 360 = 8.9166 -> 8.92
      const tier2 = service.calculateLateFee({
        pendingPrincipal: 1000,
        dueDate: new Date('2026-01-01'),
        graceDays: 0,
        annualLateFeeRate: 15,
        asOfDate: new Date('2026-01-21'),
      });
      expect(tier2.daysPastDue).toBe(20);
      expect(tier2.lateFee).toBe(8.92);

      // 45 days: 1000 * (15 * 1.09 / 100) * 45 / 360 = 20.4375 -> 20.44
      const tier3 = service.calculateLateFee({
        pendingPrincipal: 1000,
        dueDate: new Date('2026-01-01'),
        graceDays: 0,
        annualLateFeeRate: 15,
        asOfDate: new Date('2026-02-15'),
      });
      expect(tier3.daysPastDue).toBe(45);
      expect(tier3.lateFee).toBe(20.44);

      // 70 days: 1000 * (15 * 1.10 / 100) * 70 / 360 = 32.0833 -> 32.08
      const tier4 = service.calculateLateFee({
        pendingPrincipal: 1000,
        dueDate: new Date('2026-01-01'),
        graceDays: 0,
        annualLateFeeRate: 15,
        asOfDate: new Date('2026-03-12'),
      });
      expect(tier4.daysPastDue).toBe(70);
      expect(tier4.lateFee).toBe(32.08);
    });
  });
});
