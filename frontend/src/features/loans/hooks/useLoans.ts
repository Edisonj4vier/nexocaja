import { useCallback, useState } from 'react';
import api from '@/lib/axios';
import type {
  CreateLoanPayload,
  CreateLoanPaymentPayload,
  CreateLoanProductPayload,
  DisburseLoanPayload,
  LoanDetail,
  LoanListResponse,
  LoanProduct,
  LoanStatus,
  PaymentQuote,
  SimulateLoanPayload,
  SimulateLoanResponse,
} from '@/types/loan';

export function useLoans() {
  const [products, setProducts] = useState<LoanProduct[]>([]);
  const [loansData, setLoansData] = useState<LoanListResponse | null>(null);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [isLoadingLoans, setIsLoadingLoans] = useState(false);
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

  const fetchLoans = useCallback(
    async (params?: {
      page?: number;
      limit?: number;
      search?: string;
      status?: LoanStatus | '';
    }) => {
      setIsLoadingLoans(true);
      try {
        const query = new URLSearchParams();
        if (params?.page) query.set('page', String(params.page));
        if (params?.limit) query.set('limit', String(params.limit));
        if (params?.search) query.set('search', params.search);
        if (params?.status) query.set('status', params.status);

        const { data } = await api.get<LoanListResponse>(`/loans?${query.toString()}`);
        setLoansData(data);
        return data;
      } finally {
        setIsLoadingLoans(false);
      }
    },
    [],
  );

  const fetchLoanDetail = useCallback(async (id: string) => {
    const { data } = await api.get<LoanDetail>(`/loans/${id}`);
    return data;
  }, []);

  const createLoan = useCallback(async (payload: CreateLoanPayload) => {
    setIsSubmitting(true);
    try {
      const { data } = await api.post<LoanDetail>('/loans', payload);
      return data;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const approveLoan = useCallback(async (id: string) => {
    setIsSubmitting(true);
    try {
      const { data } = await api.patch(`/loans/${id}/approve`);
      return data;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const rejectLoan = useCallback(async (id: string, reason: string) => {
    setIsSubmitting(true);
    try {
      const { data } = await api.patch(`/loans/${id}/reject`, { reason });
      return data;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const cancelLoan = useCallback(async (id: string) => {
    setIsSubmitting(true);
    try {
      const { data } = await api.patch(`/loans/${id}/cancel`);
      return data;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const disburseLoan = useCallback(async (id: string, payload: DisburseLoanPayload) => {
    setIsSubmitting(true);
    try {
      const { data } = await api.post<LoanDetail>(`/loans/${id}/disburse`, payload);
      return data;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const exportLoanSchedule = useCallback(async (id: string, format: 'pdf' | 'xlsx') => {
    setIsExporting(true);
    try {
      const response = await api.get<Blob>(
        `/loans/${id}/schedule/export?format=${format}`,
        { responseType: 'blob' },
      );
      return response.data;
    } finally {
      setIsExporting(false);
    }
  }, []);

  const fetchPaymentQuote = useCallback(async (loanId: string) => {
    const { data } = await api.get<PaymentQuote>(`/loans/${loanId}/payment-quote`);
    return data;
  }, []);

  const recordPayment = useCallback(
    async (loanId: string, payload: CreateLoanPaymentPayload) => {
      setIsSubmitting(true);
      try {
        const { data } = await api.post(`/loans/${loanId}/payments`, payload);
        return data;
      } finally {
        setIsSubmitting(false);
      }
    },
    [],
  );

  const fetchPaymentVoucher = useCallback(
    async (loanId: string, paymentId: string) => {
      const response = await api.get<Blob>(
        `/loans/${loanId}/payments/${paymentId}/voucher`,
        { responseType: 'blob' },
      );
      return response.data;
    },
    [],
  );

  return {
    products,
    loansData,
    isLoadingProducts,
    isLoadingLoans,
    isSimulating,
    isExporting,
    isSubmitting,
    fetchActiveProducts,
    fetchAllProducts,
    createProduct,
    updateProduct,
    simulateLoan,
    exportSimulation,
    fetchLoans,
    fetchLoanDetail,
    createLoan,
    approveLoan,
    rejectLoan,
    cancelLoan,
    disburseLoan,
    exportLoanSchedule,
    fetchPaymentQuote,
    recordPayment,
    fetchPaymentVoucher,
  };
}
