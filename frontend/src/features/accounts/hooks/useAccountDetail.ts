import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import api from '@/lib/axios';
import type { Account } from '@/types';

export function useAccountDetail(id: string | undefined) {
  const [account, setAccount] = useState<Account | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAccount = useCallback(
    async (signal?: AbortSignal) => {
      if (!id) {
        setAccount(null);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const response = await api.get<Account>(`/accounts/${id}`, { signal });
        setAccount(response.data);
      } catch (err: unknown) {
        if (axios.isCancel(err)) return;
        const msg = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string } | undefined)?.message
          : undefined;
        setError(msg || 'Error al cargar el detalle de la cuenta');
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [id],
  );

  useEffect(() => {
    setAccount(null);
    const controller = new AbortController();
    fetchAccount(controller.signal);
    return () => controller.abort();
  }, [fetchAccount]);

  return {
    account,
    isLoading,
    error,
    refetch: () => fetchAccount(),
  };
}
