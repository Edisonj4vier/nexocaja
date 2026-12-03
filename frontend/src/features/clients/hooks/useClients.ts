import { useState, useCallback, useRef } from 'react';
import axios from 'axios';
import api from '@/lib/axios';
import type { Client, ClientStatus } from '@/types';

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

const NULLABLE_OPTIONAL_FIELDS = new Set([
  'tradeName',
  'legalRepresentativeName',
  'legalRepresentativeId',
  'phone',
  'secondaryPhone',
  'email',
  'address',
  'province',
  'city',
  'parish',
  'addressReference',
  'birthDate',
  'gender',
  'maritalStatus',
  'nationality',
  'occupation',
  'profession',
  'employerCompany',
  'monthlyIncome',
  'economicActivity',
  'workAddress',
  'emergencyContactName',
  'emergencyContactRelationship',
  'emergencyContactPhone',
]);

export function sanitizeClientPayload(
  data: Record<string, unknown>,
  isUpdate: boolean,
): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(data)) {
    // Capital social is strictly derived from CONTRIBUTION accounts
    if (key === 'totalContributions') continue;

    if (value === '' || value === null) {
      if (isUpdate && NULLABLE_OPTIONAL_FIELDS.has(key)) {
        cleaned[key] = null;
      }
      continue;
    }

    if (value !== undefined) {
      cleaned[key] = value;
    }
  }

  return cleaned;
}

function extractApiError(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const msg = (err.response?.data as { message?: string | string[] } | undefined)?.message;
    if (Array.isArray(msg) && msg.length > 0) return msg.join('. ');
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return fallback;
}

export const useClients = () => {
  const [clients, setClients] = useState<Client[]>([]);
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

  const fetchClients = useCallback(async (params?: Record<string, unknown>) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      setIsLoading(true);
      setError(null);
      const response = await api.get('/clients', {
        params,
        signal: controller.signal,
      });
      const result = response.data;

      if (result && Array.isArray(result.data)) {
        setClients(result.data);
        const meta = result.meta || {};
        setPagination({
          total: meta.total ?? result.data.length,
          page: meta.page ?? 1,
          limit: meta.limit ?? 10,
          lastPage: meta.totalPages ?? meta.lastPage ?? 1,
        });
      } else if (result?.data && Array.isArray(result.data.data)) {
        setClients(result.data.data);
        const meta = result.data.meta || {};
        setPagination({
          total: meta.total ?? result.data.data.length,
          page: meta.page ?? 1,
          limit: meta.limit ?? 10,
          lastPage: meta.totalPages ?? meta.lastPage ?? 1,
        });
      } else if (Array.isArray(result)) {
        setClients(result);
        setPagination({ total: result.length, page: 1, limit: 10, lastPage: 1 });
      } else {
        setClients([]);
        setPagination({ total: 0, page: 1, limit: 10, lastPage: 1 });
      }
    } catch (err: unknown) {
      if (axios.isCancel(err)) return;
      setError(extractApiError(err, 'Error al cargar socios'));
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  const createClient = async (
    data: Record<string, unknown>,
  ): Promise<MutationResult<Client>> => {
    try {
      setIsSubmitting(true);
      setError(null);
      const payload = sanitizeClientPayload(data, false);
      const response = await api.post<Client>('/clients', payload);
      return { data: response.data, error: null };
    } catch (err: unknown) {
      const msg = extractApiError(err, 'Error al registrar el socio');
      setError(msg);
      return { data: null, error: msg };
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateClient = async (
    id: string,
    data: Record<string, unknown>,
  ): Promise<MutationResult<Client>> => {
    try {
      setIsSubmitting(true);
      setError(null);
      const payload = sanitizeClientPayload(data, true);
      const response = await api.patch<Client>(`/clients/${id}`, payload);
      return { data: response.data, error: null };
    } catch (err: unknown) {
      const msg = extractApiError(err, 'Error al actualizar el socio');
      setError(msg);
      return { data: null, error: msg };
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateClientStatus = async (
    id: string,
    status: ClientStatus,
    reason?: string,
  ): Promise<MutationResult<Client>> => {
    try {
      setIsSubmitting(true);
      setError(null);
      const response = await api.patch<Client>(`/clients/${id}/status`, {
        status,
        reason: reason?.trim() || undefined,
      });
      return { data: response.data, error: null };
    } catch (err: unknown) {
      const msg = extractApiError(err, 'Error al actualizar el estado del socio');
      setError(msg);
      return { data: null, error: msg };
    } finally {
      setIsSubmitting(false);
    }
  };

  const exportClients = async (
    format: 'excel' | 'pdf',
    params?: Record<string, unknown>,
  ) => {
    try {
      setIsLoading(true);
      const response = await api.get(`/clients/export/${format}`, {
        params,
        responseType: 'blob',
      });
      return response.data;
    } catch (err: unknown) {
      setError(extractApiError(err, 'Error al exportar socios'));
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  return {
    clients,
    pagination,
    isLoading,
    isSubmitting,
    error,
    fetchClients,
    createClient,
    updateClient,
    updateClientStatus,
    exportClients,
  };
};
