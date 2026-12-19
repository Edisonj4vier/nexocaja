import { useState, useCallback } from 'react';
import api from '@/lib/axios';
import { getApiErrorMessage } from '@/lib/utils';

export interface ReportPreviewRow {
  id: string;
  type?: string;
  amount?: string | number;
  accountNumber?: string;
  clientName?: string;
  cashier?: string;
  observations?: string;
  createdAt?: string;
  identificationType?: string;
  identificationNumber?: string;
  fullName?: string;
  phone?: string;
  email?: string;
  status?: string;
  accountsCount?: number;
  totalBalance?: string | number;
  clientIdentification?: string;
  balance?: string | number;
  openedAt?: string;
  openingBalance?: string | number;
  closingBalance?: string | number;
  movementsCount?: number;
  closedAt?: string;
  loanNumber?: string;
  clientDni?: string;
  productName?: string;
  principalAmount?: string | number;
  outstandingPrincipal?: string | number;
  interestRate?: string | number;
  termCount?: number;
  overdueInstallments?: number;
  daysPastDue?: number;
  bucket?: string;
}

export interface ReportPreviewData {
  summary?: {
    totalMovements?: number;
    totalDeposits?: string | number;
    totalWithdrawals?: string | number;
    netFlow?: string | number;
  };
  data: ReportPreviewRow[];
}

export function useReports() {
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportData, setReportData] = useState<ReportPreviewData | null>(null);

  const fetchReportPreview = useCallback(
    async (endpoint: string, params: Record<string, unknown> = {}) => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await api.get(`/reports/${endpoint}`, {
          params: { ...params, format: 'json' },
        });
        setReportData(response.data);
      } catch (err: unknown) {
        setReportData(null);
        setError(
          getApiErrorMessage(err, 'Error al obtener datos del reporte'),
        );
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  const downloadFile = async (
    endpoint: string,
    params: Record<string, unknown>,
    format: 'xlsx' | 'pdf',
    filenamePrefix: string,
  ) => {
    setIsExporting(true);
    setError(null);
    try {
      const response = await api.get(`/reports/${endpoint}`, {
        params: { ...params, format },
        responseType: 'blob',
      });

      const blob = new Blob([response.data], {
        type:
          format === 'xlsx'
            ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            : 'application/pdf',
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute(
        'download',
        `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.${format}`,
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError('Error al descargar el archivo de reporte.');
    } finally {
      setIsExporting(false);
    }
  };

  return {
    reportData,
    isLoading,
    isExporting,
    error,
    fetchReportPreview,
    downloadFile,
    clearData: () => setReportData(null),
  };
}
