import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import api from '@/lib/axios';
import type { Client360 } from '@/types';

export function useClient360(id: string | undefined) {
  const [client, setClient] = useState<Client360 | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchClient360 = useCallback(
    async (signal?: AbortSignal) => {
      if (!id) {
        setClient(null);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const response = await api.get<Client360>(`/clients/${id}/360`, { signal });
        setClient(response.data);
      } catch (err: unknown) {
        if (axios.isCancel(err)) return;
        const msg = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string } | undefined)?.message
          : undefined;
        setError(msg || 'Error al cargar el expediente del socio');
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [id],
  );

  useEffect(() => {
    setClient(null);
    const controller = new AbortController();
    fetchClient360(controller.signal);
    return () => controller.abort();
  }, [fetchClient360]);

  return {
    client,
    isLoading,
    error,
    refetch: () => fetchClient360(),
  };
}
