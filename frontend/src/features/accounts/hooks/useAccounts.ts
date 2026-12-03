import { useState, useCallback, useRef } from 'react';
import axios from 'axios';
import api from '@/lib/axios';
import type { Account, AccountStatus } from '@/types';

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  lastPage: number;
}

export interface MutationResult<T> {
  data: T | null;
  error: string | null;
}

function extractApiError(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const msg = (err.response?.data as { message?: string | string[] } | undefined)?.message;
    if (Array.isArray(msg) && msg.length > 0) return msg.join('. ');
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return fallback;
}

export const useAccounts = () => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: 10,
    lastPage: 1,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchAccounts = useCallback(async (params?: Record<string, unknown>) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      setIsLoading(true);
      setError(null);
      const response = await api.get('/accounts', {
        params,
        signal: controller.signal,
      });
      const result = response.data;

      if (result && Array.isArray(result.data)) {
        setAccounts(result.data);
        const meta = result.meta || {};
        setPagination({
          total: meta.total ?? result.data.length,
          page: meta.page ?? 1,
          limit: meta.limit ?? 10,
          lastPage: meta.totalPages ?? meta.lastPage ?? 1,
        });
      } else if (result?.data && Array.isArray(result.data.data)) {
        setAccounts(result.data.data);
        const meta = result.data.meta || {};
        setPagination({
          total: meta.total ?? result.data.data.length,
          page: meta.page ?? 1,
          limit: meta.limit ?? 10,
          lastPage: meta.totalPages ?? meta.lastPage ?? 1,
        });
      } else if (Array.isArray(result)) {
        setAccounts(result);
        setPagination({ total: result.length, page: 1, limit: 10, lastPage: 1 });
      } else {
        setAccounts([]);
        setPagination({ total: 0, page: 1, limit: 10, lastPage: 1 });
      }
    } catch (err: unknown) {
      if (axios.isCancel(err)) return;
      setError(extractApiError(err, 'Error al cargar cuentas'));
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  const updateAccountStatus = async (
    id: string,
    status: AccountStatus,
    reason?: string,
  ): Promise<MutationResult<Account>> => {
    try {
      setIsSubmitting(true);
      setError(null);
      const response = await api.patch<Account>(`/accounts/${id}/status`, {
        status,
        reason: reason?.trim() || undefined,
      });
      return { data: response.data, error: null };
    } catch (err: unknown) {
      const msg = extractApiError(err, 'Error al cambiar el estado de la cuenta');
      setError(msg);
      return { data: null, error: msg };
    } finally {
      setIsSubmitting(false);
    }
  };

  const exportAccounts = async (
    format: 'excel' | 'pdf',
    params?: Record<string, unknown>,
  ) => {
    try {
      setIsLoading(true);
      const response = await api.get(`/accounts/export/${format}`, {
        params,
        responseType: 'blob',
      });
      return response.data;
    } catch (err: unknown) {
      setError(extractApiError(err, 'Error al exportar cuentas'));
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  return {
    accounts,
    pagination,
    isLoading,
    isSubmitting,
    error,
    fetchAccounts,
    updateAccountStatus,
    exportAccounts,
  };
};
