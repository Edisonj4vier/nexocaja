import { useState, useCallback } from 'react';
import axios from 'axios';
import api from '@/lib/axios';
import { getApiErrorMessage } from '@/lib/utils';
import type { CashRegister } from '@/types';

export const useCashRegister = () => {
  const [currentRegister, setCurrentRegister] = useState<CashRegister | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCurrent = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await api.get('/cash-registers/current');
      setCurrentRegister(response.data);
    } catch (err: unknown) {
      // 404 means no open register, which is expected
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        setCurrentRegister(null);
      } else {
        setError(getApiErrorMessage(err, 'Error al consultar caja'));
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const openRegister = async (openingBalance: number, observations?: string) => {
    try {
      setIsLoading(true);
      setError(null);
      const payload: { openingBalance: number; observations?: string } = { openingBalance };
      if (observations) payload.observations = observations;
      const response = await api.post('/cash-registers/open', payload);
      setCurrentRegister(response.data);
      return true;
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Error al abrir caja'));
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const closeRegister = async (observations?: string) => {
    try {
      setIsLoading(true);
      setError(null);
      const payload: { observations?: string } = {};
      if (observations) payload.observations = observations;
      await api.post('/cash-registers/close', payload);
      setCurrentRegister(null);
      return true;
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Error al cerrar caja'));
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  return {
    currentRegister,
    isLoading,
    error,
    fetchCurrent,
    openRegister,
    closeRegister,
  };
};
