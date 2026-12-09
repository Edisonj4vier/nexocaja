import { useCallback, useState } from 'react';
import api from '@/lib/axios';
import type {
  CreateLoanProductPayload,
  LoanProduct,
  SimulateLoanPayload,
  SimulateLoanResponse,
} from '@/types/loan';

export function useLoans() {
  const [products, setProducts] = useState<LoanProduct[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchActiveProducts = useCallback(async () => {
    setIsLoadingProducts(true);
    try {
      const { data } = await api.get<LoanProduct[]>('/loan-products');
      setProducts(data);
      return data;
    } finally {
      setIsLoadingProducts(false);
    }
  }, []);

  const fetchAllProducts = useCallback(async () => {
    setIsLoadingProducts(true);
    try {
      const { data } = await api.get<LoanProduct[]>('/loan-products/all');
      setProducts(data);
      return data;
    } finally {
      setIsLoadingProducts(false);
    }
  }, []);

  const createProduct = useCallback(async (payload: CreateLoanProductPayload) => {
    setIsSubmitting(true);
    try {
      const { data } = await api.post<LoanProduct>('/loan-products', payload);
      return data;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const updateProduct = useCallback(
    async (id: string, payload: Partial<CreateLoanProductPayload>) => {
      setIsSubmitting(true);
      try {
        const { data } = await api.patch<LoanProduct>(`/loan-products/${id}`, payload);
        return data;
      } finally {
        setIsSubmitting(false);
      }
    },
    [],
  );

  const simulateLoan = useCallback(async (payload: SimulateLoanPayload) => {
    setIsSimulating(true);
    try {
      const { data } = await api.post<SimulateLoanResponse>('/loans/simulate', payload);
      return data;
    } finally {
      setIsSimulating(false);
    }
  }, []);

  const exportSimulation = useCallback(
    async (payload: SimulateLoanPayload, format: 'pdf' | 'xlsx') => {
      setIsExporting(true);
      try {
        const response = await api.post<Blob>(
          `/loans/simulate/export?format=${format}`,
          payload,
          { responseType: 'blob' },
        );
        return response.data;
      } finally {
        setIsExporting(false);
      }
    },
    [],
  );

  return {
    products,
    isLoadingProducts,
    isSimulating,
    isExporting,
    isSubmitting,
    fetchActiveProducts,
    fetchAllProducts,
    createProduct,
    updateProduct,
    simulateLoan,
    exportSimulation,
  };
}
