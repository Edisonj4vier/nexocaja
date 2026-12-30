// Shared Types: NexoCaja Core Financiero

export interface Role {
  id: string;
  name: string;
  description?: string;
}

// --- Users ---
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'LOCKED';

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  status: UserStatus;
  role: Role;
  roleId: string;
  lastLogin?: string;
  createdAt: string;
}

// --- Clients / Socios ---
export type PersonType = 'NATURAL' | 'LEGAL';
export type IdentificationType = 'CEDULA' | 'RUC' | 'PASAPORTE';
export type ClientStatus = 'ACTIVE' | 'INACTIVE' | 'BLOCKED' | 'SUSPENDED';

export interface Client {
  id: string;
  personType?: PersonType;
  memberCode?: string;
  identificationType: IdentificationType | string;
  identificationNumber: string;
  firstName: string;
  lastName: string;
  tradeName?: string | null;
  legalRepresentativeName?: string | null;
  legalRepresentativeId?: string | null;
  phone?: string | null;
  secondaryPhone?: string;
  email?: string;
  address?: string;
  province?: string;
  city?: string;
  parish?: string;
  addressReference?: string;
  birthDate?: string;
  gender?: string;
  maritalStatus?: string;
  nationality?: string;
  
  // Socioeconomic
  occupation?: string;
  profession?: string;
  employerCompany?: string;
  monthlyIncome?: number | string;
  economicActivity?: string;
  workAddress?: string;

  // Emergency contact
  emergencyContactName?: string;
  emergencyContactRelationship?: string;
  emergencyContactPhone?: string;

  // Member info
  memberType?: string;
  affiliationDate?: string;
  totalContributions?: number | string;
  agency?: string;

  // Status & Audit
  status: ClientStatus;
  statusReason?: string;
  statusChangedAt?: string;
  statusChangedBy?: string;

  accounts?: Account[];
  _count?: {
    accounts: number;
  };
  createdAt: string;
  updatedAt: string;
}

// --- Financial Products ---
export type ProductType = 'SAVINGS' | 'PROGRAMMED_SAVINGS' | 'TERM_DEPOSIT' | 'CONTRIBUTION';
export type ProductStatus = 'ACTIVE' | 'INACTIVE';

export interface FinancialProduct {
  id: string;
  code: string;
  name: string;
  type: ProductType;
  interestRate: number | string;
  interestPeriodicity: string;
  minOpeningAmount: number | string;
  minBalance: number | string;
  accountingAccount?: string;
  accountingInterest?: string;
  accountingCash?: string;
  status: ProductStatus | string;
}

// --- Beneficiaries ---
export interface Beneficiary {
  id?: string;
  accountId?: string;
  fullName: string;
  identificationNumber?: string;
  relationship: string;
  percentage: number;
}

// --- Accounts ---
export type AccountStatus = 'ACTIVE' | 'BLOCKED' | 'INACTIVE' | 'CLOSED' | 'FROZEN';

export interface Account {
  id: string;
  accountNumber: string;
  clientId: string;
  client?: Client;
  productId?: string;
  product?: FinancialProduct;
  currency?: string;
  openingAmount?: number | string;
  interestRate?: number | string;
  agency?: string;
  balance: string | number;
  blockedBalance?: string | number;
  availableBalance?: string | number;
  status: AccountStatus;
  statusReason?: string | null;
  statusChangedAt?: string | null;
  statusChangedBy?: string | null;
  openedAt: string;
  closedAt?: string | null;
  passbookNumber?: string | null;
  passbookIssuedAt?: string | null;
  beneficiaries?: Beneficiary[];
  movements?: Movement[];
  _count?: {
    movements: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface PassbookRow {
  lineNumber: number;
  globalIndex: number;
  date: string;
  value: string;
  balance: string;
  transCode: string;
  reference: string;
  isCredit: boolean;
}

export interface PassbookPage {
  pageNumber: number;
  rows: PassbookRow[];
}

export interface AccountPassbook {
  account: {
    id: string;
    accountNumber: string;
    productName: string;
    agency: string;
    status: AccountStatus;
  };
  client: {
    id: string;
    fullName: string;
    identificationNumber: string;
    memberCode: string;
  };
  passbookNumber: string | null;
  issuedAt: string | null;
  pageSize: number;
  totalMovements: number;
  totalPages: number;
  pages: PassbookPage[];
}

// --- Socio 360 Summary ---
export interface Client360 extends Client {
  accounts: Account[];
  summary: {
    totalSavings: number;
    totalContributions: number;
    accountsCount: number;
    activeAccountsCount: number;
    recentMovementsCount: number;
  };
  recentMovements: Movement[];
}

// --- Cash Registers ---
export type CashRegisterStatus = 'OPEN' | 'CLOSED';

export interface CashRegister {
  id: string;
  userId: string;
  user?: User;
  openingBalance: string | number;
  closingBalance?: string | number | null;
  status: CashRegisterStatus;
  openedAt: string;
  closedAt?: string | null;
  observations?: string | null;
  movements?: Movement[];
}

// --- Movements ---
export type MovementType = 'DEPOSIT' | 'WITHDRAWAL' | 'LOAN_DISBURSEMENT' | 'LOAN_PAYMENT';

export interface Movement {
  id: string;
  type: MovementType;
  amount: string | number;
  accountId: string;
  account?: Account;
  cashRegisterId: string;
  cashRegister?: CashRegister;
  userId: string;
  user?: User;
  observations?: string | null;
  createdAt: string;
}

// --- Dashboard ---
export interface DashboardSummary {
  totalClients: number;
  clientsByGender?: {
    male: number;
    female: number;
    unspecified: number;
  };
  activeAccounts: number;
  totalUsers: number;
  todayDeposits: {
    total: number;
    count: number;
  };
  todayWithdrawals: {
    total: number;
    count: number;
  };
  loanPortfolio?: {
    activeCount: number;
    activeBalance: number;
    overdueCount: number;
    overdueBalance: number;
    todayPaymentsTotal: number;
    todayPaymentsCount: number;
  };
  currentCashRegister: {
    id: string;
    status: CashRegisterStatus;
    openingBalance: number;
    currentBalance: number;
    openedAt: string;
    movementsCount: number;
  } | null;
  recentMovements: Movement[];
}

// --- Reports ---
export type ReportFormatType = 'json' | 'xlsx' | 'pdf';

export interface ReportFilter {
  format?: ReportFormatType;
  startDate?: string;
  endDate?: string;
  status?: string;
  type?: MovementType;
  accountId?: string;
  cashRegisterId?: string;
  userId?: string;
}

// --- Vouchers (Comprobantes estilo Banco Pichincha / Produbanco) ---
export interface TransactionVoucher {
  id: string;
  documentNumber: string;
  type: MovementType;
  amount: number;
  previousBalance: number;
  newBalance: number;
  observations?: string | null;
  createdAt: string;
  accountId: string;
  accountNumber: string;
  productName?: string;
  agency?: string;
  clientId: string;
  clientName: string;
  clientDni?: string;
  cashierId?: string;
  cashierName: string;
  cashRegisterId?: string;
}

// --- Estado de Cuenta (Modelo Cooperativo Daquilema / Integración) ---
export interface StatementConciliation {
  saldoAnterior: number;
  totalCreditos: number;
  totalDebitos: number;
  saldoActual: number;
  saldoPromedio?: number;
}

export interface StatementMovement {
  id: string;
  date: string;
  time: string;
  createdAt: string;
  type: MovementType;
  transaction: string;
  detail: string;
  document: string;
  debit: number;
  credit: number;
  amount: number;
  balance: number;
  cashierName?: string;
}

export interface AccountStatement {
  account: {
    id: string;
    accountNumber: string;
    productName: string;
    productType?: string;
    agency?: string;
    status: AccountStatus;
    interestRate?: number;
    openedAt?: string;
  };
  client: {
    id: string;
    fullName: string;
    firstName: string;
    lastName: string;
    identificationType?: string;
    identificationNumber: string;
    phone?: string;
    address?: string;
    city?: string;
    province?: string;
    memberCode?: string;
  };
  period: {
    startDate: string;
    endDate: string;
  };
  conciliation: StatementConciliation;
  movements: StatementMovement[];
}

