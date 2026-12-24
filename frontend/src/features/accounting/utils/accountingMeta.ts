import type { AccountingAccountType } from '../schemas/accounting.schema';

export const ACCOUNT_TYPE_META: Record<
  AccountingAccountType,
  { label: string; prefix: string; badgeClass: string }
> = {
  ASSET: {
    label: 'Activo',
    prefix: '1',
    badgeClass:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  },
  LIABILITY: {
    label: 'Pasivo',
    prefix: '2',
    badgeClass:
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  },
  EQUITY: {
    label: 'Patrimonio',
    prefix: '3',
    badgeClass:
      'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300',
  },
  INCOME: {
    label: 'Ingresos',
    prefix: '5',
    badgeClass:
      'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-300',
  },
  EXPENSE: {
    label: 'Gastos',
    prefix: '4',
    badgeClass:
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300',
  },
};

export const ACCOUNT_TYPE_OPTIONS: Array<{
  value: AccountingAccountType;
  label: string;
}> = [
  { value: 'ASSET', label: '1 — Activo' },
  { value: 'LIABILITY', label: '2 — Pasivo' },
  { value: 'EQUITY', label: '3 — Patrimonio' },
  { value: 'EXPENSE', label: '4 — Gastos' },
  { value: 'INCOME', label: '5 — Ingresos' },
];
