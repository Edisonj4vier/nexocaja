export type AmortizationMethod = 'FRENCH' | 'GERMAN' | 'FLAT';
export type LoanFrequency = 'MONTHLY' | 'BIWEEKLY' | 'WEEKLY';
export type LoanStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'ACTIVE'
  | 'OVERDUE'
  | 'PAID_OFF'
  | 'REJECTED'
  | 'CANCELLED';
export type InstallmentStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE';
export type LoanPaymentMethod = 'CASH' | 'ACCOUNT_DEBIT';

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
  accountingPortfolio?: string | null;
  accountingOverdue?: string | null;
  accountingInterestIncome?: string | null;
  accountingLateFeeIncome?: string | null;
  accountingProvision?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
}

export interface SimulateLoanPayload {
  clientId?: string;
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
  days?: number;
  principalAmount: number;
  interestAmount: number;
  programmedSavingsAmount?: number;
  variableAmount?: number;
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
  totalProgrammedSavings?: number;
  totalVariableAmount?: number;
  totalPayable: number;
}

export interface AmortizationResult {
  summary: AmortizationSummary;
  schedule: AmortizationInstallment[];
}

export interface SimulateLoanResponse extends AmortizationResult {
  productName?: string;
  clientName?: string;
  clientIdentification?: string;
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

export interface LoanGuarantorInput {
  clientId?: string;
  fullName: string;
  identificationNumber: string;
  phone?: string;
  relationship: string;
  monthlyIncome?: number;
}

export interface CreateLoanPayload {
  clientId: string;
  productId: string;
  disbursementAccountId?: string;
  principalAmount: number;
  termCount: number;
  interestRate?: number;
  amortizationMethod?: AmortizationMethod;
  frequency?: LoanFrequency;
  firstPaymentDate?: string;
  purpose?: string;
  observations?: string;
  guarantors?: LoanGuarantorInput[];
}

export interface LoanInstallmentRecord {
  id: string;
  installmentNumber: number;
  dueDate: string;
  principalAmount: string | number;
  interestAmount: string | number;
  programmedSavingsAmount?: string | number;
  totalAmount: string | number;
  remainingBalance: string | number;
  paidPrincipal: string | number;
  paidInterest: string | number;
  paidLateFee: string | number;
  lateFeeAmount: string | number;
  status: InstallmentStatus;
  paidAt?: string | null;
}

export interface LoanListItem {
  id: string;
  loanNumber: string;
  principalAmount: string | number;
  interestRate: string | number;
  termCount: number;
  frequency: LoanFrequency;
  amortizationMethod: AmortizationMethod;
  totalInterest: string | number;
  totalPayable: string | number;
  outstandingPrincipal: string | number;
  status: LoanStatus;
  requestedAt: string;
  approvedAt?: string | null;
  disbursedAt?: string | null;
  client: {
    id: string;
    memberCode?: string | null;
    firstName: string;
    lastName: string;
    identificationNumber: string;
  };
  product: {
    id: string;
    code: string;
    name: string;
  };
  disbursementAccount?: {
    id: string;
    accountNumber: string;
  } | null;
}

export interface LoanDetail extends LoanListItem {
  purpose?: string | null;
  observations?: string | null;
  rejectionReason?: string | null;
  firstPaymentDate?: string | null;
  graceDays: number;
  lateFeeRate: string | number;
  client: LoanListItem['client'] & {
    monthlyIncome?: string | number | null;
    totalContributions: string | number;
    accounts?: Array<{
      id: string;
      accountNumber: string;
      balance: string | number;
      status: string;
      product?: { name: string; type: string };
    }>;
  };
  product: LoanProduct;
  disbursementAccount?: {
    id: string;
    accountNumber: string;
    balance: string | number;
    product?: { name: string };
  } | null;
  guarantors: Array<LoanGuarantorInput & { id: string }>;
  installments: LoanInstallmentRecord[];
  payments: Array<{
    id: string;
    receiptNumber: string;
    paymentMethod: LoanPaymentMethod;
    totalAmount: string | number;
    principalPaid: string | number;
    interestPaid: string | number;
    lateFeePaid: string | number;
    paymentDate: string;
    observations?: string | null;
    user?: { firstName: string; lastName: string };
  }>;
  createdBy?: { firstName: string; lastName: string } | null;
  approvedBy?: { firstName: string; lastName: string } | null;
  disbursedBy?: { firstName: string; lastName: string } | null;
}

export interface LoanListResponse {
  data: LoanListItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  summary: {
    activePortfolioBalance: number;
    activeCount: number;
    pendingApprovalCount: number;
    overdueCount: number;
  };
}

export interface DisburseLoanPayload {
  disbursementAccountId?: string;
  firstPaymentDate?: string;
  observations?: string;
}

export interface PaymentQuote {
  loanId: string;
  loanNumber: string;
  suggestedAmount: number;
  totalLateFee: number;
  totalPayoffAmount: number;
  pendingInstallmentsCount: number;
  nextInstallment: {
    installmentId: string;
    installmentNumber: number;
    dueDate: string;
    daysPastDue: number;
    pendingPrincipal: number;
    pendingInterest: number;
    pendingLateFee: number;
    pendingTotal: number;
  } | null;
}

export interface CreateLoanPaymentPayload {
  amount: number;
  paymentMethod: LoanPaymentMethod;
  accountId?: string;
  observations?: string;
}
