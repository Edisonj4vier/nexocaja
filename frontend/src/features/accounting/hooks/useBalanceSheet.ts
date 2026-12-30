import { useCallback, useEffect, useState } from 'react';
import api from '@/lib/axios';
import { getApiErrorMessage } from '@/lib/utils';

export interface BalanceSheetLine {
  code: string;
  name: string;
  amount: number;
  isDerived: boolean;
  level?: number;
  isGroup?: boolean;
}

export interface BalanceSheetLoanRow {
  id: string;
  loanNumber: string;
  status: string;
  productCode: string;
  productName: string;
  clientName: string;
  principalAmount: number;
  outstandingPrincipal: number;
  disbursementMethod: string;
  disbursedAt: string | null;
}

export interface BalanceSheetData {
  generatedAt: string;
  equationBalanced: boolean;
  totals: {
    assets: number;
    liabilities: number;
    equity: number;
    liabilitiesAndEquity: number;
    disbursedLoans: number;
    portfolioOutstanding: number;
    estimatedAvailableFunds: number;
    openCashBalance: number;
    interestCollected: number;
    interestReceivable?: number;
    totalIncome?: number;
  };
  assets: BalanceSheetLine[];
  liabilities: BalanceSheetLine[];
  equity: BalanceSheetLine[];
  income?: BalanceSheetLine[];
  loans: BalanceSheetLoanRow[];
}

export function useBalanceSheet() {
  const [data, setData] = useState<BalanceSheetData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBalanceSheet = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.get<BalanceSheetData>('/accounting/balance-sheet', {
        signal,
      });
      setData(res.data);
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'CanceledError') return;
      setError(
        getApiErrorMessage(err, 'No se pudo cargar el Balance General.'),
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetchBalanceSheet(controller.signal);
    return () => controller.abort();
  }, [fetchBalanceSheet]);

  return {
    data,
    isLoading,
    error,
    refetch: fetchBalanceSheet,
  };
}
