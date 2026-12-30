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
      disbursementDate: new Date('2026-01-01'),
      firstPaymentDate: new Date('2026-02-01'),
    });

    expect(result.schedule).toHaveLength(12);
    expect(result.summary.firstInstallmentAmount).toBeCloseTo(88.9, 2);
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

  it('computes constant Actual/360 French installments without large final-installment drop', () => {
    const result = service.calculateSchedule({
      principalAmount: 1000,
      termCount: 12,
      annualInterestRate: 36,
      method: AmortizationMethod.FRENCH,
      frequency: LoanFrequency.MONTHLY,
      disbursementDate: new Date('2026-12-29'),
      firstPaymentDate: new Date('2027-01-19'),
      programmedSavingsAmount: 1,
    });

    expect(result.schedule[0].days).toBe(21);
    expect(result.schedule[0].totalAmount).toBe(100.71);
    expect(result.schedule[10].totalAmount).toBe(100.71);
    expect(result.schedule[11].totalAmount).toBe(100.78);
    expect(result.schedule[11].remainingBalance).toBe(0);
    expect(result.summary.totalInterest).toBe(196.59);
  });

  it('uses America/Guayaquil local date for real disbursement timestamps after 19:00', () => {
    // 2026-12-29T00:54:00Z is 2026-12-28 19:54 in Ecuador (UTC-5)
    const result = service.calculateSchedule({
      principalAmount: 1000,
      termCount: 12,
      annualInterestRate: 36,
      method: AmortizationMethod.FRENCH,
      frequency: LoanFrequency.MONTHLY,
      disbursementDate: new Date('2026-12-29T00:54:00.000Z'),
      firstPaymentDate: new Date('2027-01-19T00:00:00.000Z'),
    });

    expect(result.schedule[0].days).toBe(22);
    expect(result.schedule[0].interestAmount).toBe(22);
  });

  it('computes FLAT schedule with rounding delta separated into variableAmount and base interest preserved', () => {
    const result = service.calculateSchedule({
      principalAmount: 1000,
      termCount: 12,
      annualInterestRate: 36,
      method: AmortizationMethod.FLAT,
      frequency: LoanFrequency.MONTHLY,
      disbursementDate: new Date('2026-12-28'),
      firstPaymentDate: new Date('2027-01-28'),
    });

    expect(result.schedule).toHaveLength(12);
    // Cuotas 1-11: 83.33 + 30.00 = 113.33 -> 113.50 (+0.17 en Cuota Variable)
    expect(result.schedule[0].principalAmount).toBe(83.33);
    expect(result.schedule[0].interestAmount).toBe(30);
    expect(result.schedule[0].variableAmount).toBe(0.17);
    expect(result.schedule[0].totalAmount).toBe(113.5);
    expect(result.schedule[10].totalAmount).toBe(113.5);
    // Cuota 12: 83.37 + 30.00 = 113.37 -> 113.50 (+0.13 en Cuota Variable)
    expect(result.schedule[11].principalAmount).toBe(83.37);
    expect(result.schedule[11].interestAmount).toBe(30);
    expect(result.schedule[11].variableAmount).toBe(0.13);
    expect(result.schedule[11].totalAmount).toBe(113.5);
    expect(result.schedule[11].remainingBalance).toBe(0);
    expect(result.summary.totalInterest).toBe(360);
    expect(result.summary.totalVariableAmount).toBe(2);
    expect(result.summary.totalPayable).toBe(1362);

    const withSavings = service.calculateSchedule({
      principalAmount: 1000,
      termCount: 12,
      annualInterestRate: 36,
      method: AmortizationMethod.FLAT,
      frequency: LoanFrequency.MONTHLY,
      disbursementDate: new Date('2026-12-28'),
      firstPaymentDate: new Date('2027-01-28'),
      programmedSavingsAmount: 1,
    });
    expect(withSavings.schedule[0].interestAmount).toBe(30);
    expect(withSavings.schedule[0].variableAmount).toBe(0.17);
    expect(withSavings.schedule[0].totalAmount).toBe(114.5);
    expect(withSavings.schedule[11].interestAmount).toBe(30);
    expect(withSavings.schedule[11].variableAmount).toBe(0.13);
    expect(withSavings.schedule[11].totalAmount).toBe(114.5);
    expect(withSavings.summary.totalInterest).toBe(360);
    expect(withSavings.summary.totalVariableAmount).toBe(2);
    expect(withSavings.summary.totalProgrammedSavings).toBe(12);
    expect(withSavings.summary.totalPayable).toBe(1374);
  });

  it('rounds FLAT final installment up to next 1.00 when decimals exceed 0.50 and leaves .00 untouched', () => {
    // Use 1000, 36%, 11m: 1000 * 0.36 * (11/12) = 330 -> 30/mo; 1000 / 11 = 90.91 -> raw final 90.90 + 30.00 = 120.90 -> 121.00
    const aboveHalf = service.calculateSchedule({
      principalAmount: 1000,
      termCount: 11,
      annualInterestRate: 36,
      method: AmortizationMethod.FLAT,
      frequency: LoanFrequency.MONTHLY,
      disbursementDate: new Date('2026-01-01'),
      firstPaymentDate: new Date('2026-02-01'),
    });
    expect(aboveHalf.schedule[10].totalAmount).toBe(121);
    expect(aboveHalf.schedule[10].interestAmount).toBe(30);
    expect(aboveHalf.schedule[10].variableAmount).toBe(0.1);
    expect(aboveHalf.schedule[10].remainingBalance).toBe(0);

    // Exact .00 stays .00: 1200 / 12 = 100, interest 432 / 12 = 36 -> 136.00
    const exactWhole = service.calculateSchedule({
      principalAmount: 1200,
      termCount: 12,
      annualInterestRate: 36,
      method: AmortizationMethod.FLAT,
      frequency: LoanFrequency.MONTHLY,
      disbursementDate: new Date('2026-01-01'),
      firstPaymentDate: new Date('2026-02-01'),
    });
    expect(exactWhole.schedule[11].totalAmount).toBe(136);
    expect(exactWhole.schedule[11].interestAmount).toBe(36);
    expect(exactWhole.schedule[11].variableAmount).toBe(0);
    expect(exactWhole.summary.totalInterest).toBe(432);
    expect(exactWhole.summary.totalVariableAmount).toBe(0);
  });

  it('clamps monthly due dates to month-end instead of overflowing when starting on day 31', () => {
    const result = service.calculateSchedule({
      principalAmount: 1000,
      termCount: 12,
      annualInterestRate: 16,
      method: AmortizationMethod.FRENCH,
      frequency: LoanFrequency.MONTHLY,
      disbursementDate: new Date('2026-12-25'),
      firstPaymentDate: new Date('2026-12-31'),
    });

    expect(result.schedule.map((r) => r.dueDate)).toEqual([
      '2026-12-31',
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
      '2027-05-31',
      '2027-06-30',
      '2027-07-31',
      '2027-08-31',
      '2027-09-30',
      '2027-10-31',
      '2027-11-30',
    ]);
  });

  it('handles 0% interest rate cleanly in FLAT method', () => {
    const result = service.calculateSchedule({
      principalAmount: 600,
      termCount: 6,
      annualInterestRate: 0,
      method: AmortizationMethod.FLAT,
      frequency: LoanFrequency.MONTHLY,
      disbursementDate: new Date('2026-01-01'),
      firstPaymentDate: new Date('2026-02-01'),
    });

    expect(result.summary.totalInterest).toBe(0);
    expect(result.summary.totalPayable).toBe(600);
    expect(result.schedule[5].remainingBalance).toBe(0);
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
