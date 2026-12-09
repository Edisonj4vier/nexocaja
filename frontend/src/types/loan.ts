export type AmortizationMethod = 'FRENCH' | 'GERMAN';
export type LoanFrequency = 'MONTHLY' | 'BIWEEKLY' | 'WEEKLY';

export interface LoanProduct {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  minAmount: string | number;
  maxAmount: string | number;
  minTermMonths: number;
  maxTermMonths: number;
  interestRate: string | number;
  lateFeeRate: string | number;
  graceDays: number;
  defaultAmortizationMethod: AmortizationMethod;
  minContributionRatio: string | number;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
}

export interface SimulateLoanPayload {
  productId?: string;
  principalAmount: number;
  termCount: number;
  interestRate: number;
  amortizationMethod: AmortizationMethod;
  frequency: LoanFrequency;
  firstPaymentDate?: string;
  includeComparison?: boolean;
}

export interface AmortizationInstallment {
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
  schedule: AmortizationInstallment[];
}

export interface SimulateLoanResponse extends AmortizationResult {
  productName?: string;
  comparison?: AmortizationResult;
}

export interface CreateLoanProductPayload {
  code: string;
  name: string;
  description?: string;
  minAmount: number;
  maxAmount: number;
  minTermMonths: number;
  maxTermMonths: number;
  interestRate: number;
  lateFeeRate?: number;
  graceDays?: number;
  defaultAmortizationMethod?: AmortizationMethod;
  minContributionRatio?: number;
  status?: 'ACTIVE' | 'INACTIVE';
}
