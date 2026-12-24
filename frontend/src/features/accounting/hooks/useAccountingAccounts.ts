import { useCallback, useEffect, useState } from 'react';
import api from '@/lib/axios';
import { getApiErrorMessage } from '@/lib/utils';
import type {
  AccountingAccount,
  AccountingAccountType,
  CreateAccountingAccountFormValues,
  UpdateAccountingAccountFormValues,
} from '../schemas/accounting.schema';

export interface AccountingAccountFilters {
  search?: string;
  type?: AccountingAccountType | '';
  isDetail?: 'all' | 'true' | 'false';
  isActive?: 'all' | 'true' | 'false';
}

export function useAccountingAccounts(filters: AccountingAccountFilters) {
  const [accounts, setAccounts] = useState<AccountingAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAccounts = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setError(null);
      try {
        const params: Record<string, string> = {};
        if (filters.search?.trim()) params.search = filters.search.trim();
        if (filters.type) params.type = filters.type;
        if (filters.isDetail && filters.isDetail !== 'all') {
          params.isDetail = filters.isDetail;
        }
        if (filters.isActive && filters.isActive !== 'all') {
          params.isActive = filters.isActive;
        }

        const res = await api.get<AccountingAccount[]>(
          '/accounting/accounts',
          { params, signal },
        );
        setAccounts(Array.isArray(res.data) ? res.data : []);
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'CanceledError') return;
        setError(
          getApiErrorMessage(err, 'No se pudo cargar el plan de cuentas.'),
        );
      } finally {
        setIsLoading(false);
      }
    },
    [filters.search, filters.type, filters.isDetail, filters.isActive],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchAccounts(controller.signal);
    return () => controller.abort();
  }, [fetchAccounts]);

  const createAccount = async (values: CreateAccountingAccountFormValues) => {
    const payload = {
      code: values.code,
      name: values.name,
      type: values.type,
      ...(values.parentId ? { parentId: values.parentId } : {}),
      isDetail: values.isDetail,
      allowManual: values.allowManual,
    };
    const res = await api.post<AccountingAccount>(
      '/accounting/accounts',
      payload,
    );
    await fetchAccounts();
    return res.data;
  };

  const updateAccount = async (
    id: string,
    values: UpdateAccountingAccountFormValues,
  ) => {
    const res = await api.patch<AccountingAccount>(
      `/accounting/accounts/${id}`,
      values,
    );
    await fetchAccounts();
    return res.data;
  };

  return {
    accounts,
    isLoading,
    error,
    refetch: fetchAccounts,
    createAccount,
    updateAccount,
  };
}
