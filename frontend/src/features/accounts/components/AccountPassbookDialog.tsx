import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  Landmark,
  Loader2,
  Printer,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import api from '@/lib/axios';
import { downloadFile, getApiErrorMessage } from '@/lib/utils';
import { printPdf } from '@/lib/print-pdf';
import { toast } from '@/stores/toast.store';
import type { AccountPassbook } from '@/types';

interface AccountPassbookDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accountId: string;
}

export function AccountPassbookDialog({
  open,
  onOpenChange,
  accountId,
}: AccountPassbookDialogProps) {
  const [passbook, setPassbook] = useState<AccountPassbook | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isIssuing, setIsIssuing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPassbook = useCallback(async () => {
    if (!accountId) return;
    setIsLoading(true);
    setError(null);
    try {
      const { data } = await api.get<AccountPassbook>(
        `/accounts/${accountId}/passbook`,
      );
      setPassbook(data);
      setCurrentPage(data.totalPages || 1);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Error al cargar la libreta de ahorros.'));
    } finally {
      setIsLoading(false);
    }
  }, [accountId]);

  useEffect(() => {
    if (open && accountId) {
      void fetchPassbook();
    }
  }, [open, accountId, fetchPassbook]);

  const handleIssuePassbook = async () => {
    setIsIssuing(true);
    try {
      const { data } = await api.post<{
        passbookNumber: string;
        passbookIssuedAt: string;
      }>(`/accounts/${accountId}/passbook/issue`);
      toast.success(
        'Libreta emitida',
        `Se asignó el N° de Libreta ${data.passbookNumber}.`,
      );
      await fetchPassbook();
    } catch (err: unknown) {
      toast.error(
        'Error al emitir libreta',
        getApiErrorMessage(err, 'No se pudo emitir la libreta de ahorros.'),
      );
    } finally {
      setIsIssuing(false);
    }
  };

  const handlePdfAction = async (mode: 'download' | 'print', onlyCurrentPage = false) => {
    setIsExporting(true);
    try {
      const params: Record<string, number> = {};
      if (onlyCurrentPage) {
        params.page = currentPage;
      }
      const response = await api.get(`/accounts/${accountId}/passbook/pdf`, {
        params,
        responseType: 'blob',
      });
      const filename = `libreta-ahorros-${passbook?.account.accountNumber || accountId}${onlyCurrentPage ? `-p${currentPage}` : ''}.pdf`;

      if (mode === 'download') {
        downloadFile(response.data, filename, 'application/pdf');
      } else {
        await printPdf(response.data, filename);
      }

      if (!passbook?.passbookNumber) {
        await fetchPassbook();
      }
    } catch (err: unknown) {
      toast.error(
        'Error al generar PDF',
        getApiErrorMessage(err, 'No se pudo generar el PDF de la libreta.'),
      );
    } finally {
      setIsExporting(false);
    }
  };

  const activePageData =
    passbook?.pages.find((p) => p.pageNumber === currentPage) ??
    passbook?.pages[0];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[92vh] overflow-y-auto p-0 gap-0">
        <DialogHeader className="px-5 py-3.5 border-b border-slate-200 dark:border-zinc-800 pr-12">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-zinc-100">
              <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Libreta de Ahorros
              {passbook?.passbookNumber && (
                <Badge
                  variant="outline"
                  className="font-mono text-[11px] border-emerald-200 text-emerald-700 dark:text-emerald-300 dark:border-emerald-700"
                >
                  N° {passbook.passbookNumber}
                </Badge>
              )}
            </DialogTitle>
          </div>
        </DialogHeader>

        {/* Action Toolbar */}
        <div className="px-5 py-2.5 bg-slate-50 dark:bg-zinc-900/60 border-b border-slate-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {passbook && passbook.totalPages > 1 && (
              <div className="flex items-center gap-1 text-xs text-slate-600 dark:text-zinc-300">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  aria-label="Página anterior"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </Button>
                <span className="px-1.5 font-mono text-[11px]">
                  Pág. {currentPage} / {passbook.totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  disabled={currentPage >= passbook.totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(passbook.totalPages, p + 1))
                  }
                  aria-label="Página siguiente"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            )}
            {passbook && !passbook.passbookNumber && (
              <Button
                type="button"
                size="sm"
                onClick={handleIssuePassbook}
                disabled={isIssuing}
                className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
              >
                {isIssuing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <BookOpen className="w-3.5 h-3.5" />
                )}
                Emitir Libreta
              </Button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handlePdfAction('print', true)}
              disabled={isExporting || isLoading || !passbook}
              className="h-7 text-xs gap-1.5"
            >
              {isExporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Printer className="w-3.5 h-3.5" />
              )}
              Imprimir pág.
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => handlePdfAction('download', false)}
              disabled={isExporting || isLoading || !passbook}
              className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
            >
              {isExporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              Descargar PDF (A5)
            </Button>
          </div>
        </div>

        {/* Passbook Preview Body */}
        <div className="p-5 bg-slate-100/70 dark:bg-zinc-950/60">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center text-slate-500 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
              <span className="text-xs">Cargando libreta de ahorros...</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
              {error}
            </div>
          ) : passbook && activePageData ? (
            <div className="mx-auto max-w-[540px] bg-white text-slate-900 rounded-md shadow-md border border-slate-300 p-4 space-y-2">
              {/* Institutional Header: N° LIBRETA (top-left) + NexoCaja & Title (top-right) */}
              <div className="flex items-center justify-between gap-2 pb-1">
                <div className="border border-emerald-600 bg-slate-50 rounded px-2.5 py-1 leading-tight">
                  <div className="text-[8px] font-bold uppercase tracking-wider text-slate-500">
                    N° Libreta
                  </div>
                  <div className="font-mono font-extrabold text-sm text-slate-900">
                    {passbook.passbookNumber || 'SIN EMITIR'}
                  </div>
                </div>
                <div className="flex items-center gap-2 text-right">
                  <div className="leading-tight">
                    <div className="font-extrabold text-base text-emerald-600 tracking-tight">
                      NexoCaja
                    </div>
                    <div className="font-extrabold text-xs tracking-wide text-slate-900">
                      LIBRETA DE AHORROS
                    </div>
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Landmark className="w-4 h-4" />
                  </div>
                </div>
              </div>

              {/* Tagline Banner */}
              <div className="bg-emerald-600 text-white text-center text-[11px] italic font-medium py-1 rounded-t-sm">
                Solidaria con la gente
              </div>

              {/* Socio / Account Metadata Strip: Left (SOCIO + C.I.), Right (CUENTA) */}
              <div className="border border-emerald-600 bg-slate-50 px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-3 -mt-2">
                <div className="min-w-0 space-y-0.5">
                  <div className="truncate">
                    <span className="font-bold text-slate-700">SOCIO: </span>
                    <span className="font-medium text-slate-900">
                      {passbook.client.fullName}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-700">C.I.: </span>
                    <span className="font-mono text-slate-900">
                      {passbook.client.identificationNumber}
                    </span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-bold text-slate-700">CUENTA: </span>
                  <span className="font-mono font-bold text-slate-900">
                    {passbook.account.accountNumber}
                  </span>
                </div>
              </div>

              {/* 30-row ruled grid */}
              <div className="border border-emerald-600 rounded-b-sm overflow-hidden">
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className="bg-slate-900 text-white font-bold text-[10px]">
                      <th className="w-7 py-1 px-1 text-center">#</th>
                      <th className="w-24 py-1 px-1.5 text-left">FECHA</th>
                      <th className="w-24 py-1 px-1.5 text-right">VALOR</th>
                      <th className="w-24 py-1 px-1.5 text-right">SALDO</th>
                      <th className="w-16 py-1 px-1 text-center">TRANS.</th>
                      <th className="py-1 px-1.5 text-center">REF.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activePageData.rows.map((row, idx) => (
                      <tr
                        key={row.globalIndex}
                        className={
                          idx % 2 === 1 ? 'bg-slate-200/75 h-5' : 'bg-white h-5'
                        }
                      >
                        <td className="text-center text-[9px] text-slate-500 font-mono px-1">
                          {row.lineNumber}.
                        </td>
                        <td className="font-mono text-[10px] px-1.5 text-slate-800">
                          {row.date}
                        </td>
                        <td
                          className={`font-mono text-[10px] px-1.5 text-right font-semibold ${
                            row.date
                              ? row.isCredit
                                ? 'text-emerald-700'
                                : 'text-rose-700'
                              : ''
                          }`}
                        >
                          {row.value}
                        </td>
                        <td className="font-mono text-[10px] px-1.5 text-right text-slate-900">
                          {row.balance}
                        </td>
                        <td className="font-mono text-[10px] px-1 text-center text-slate-700">
                          {row.transCode}
                        </td>
                        <td className="font-mono text-[9.5px] px-1.5 text-center text-slate-600">
                          {row.reference}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Footer Banner */}
              <div className="bg-emerald-600 text-white text-center rounded-sm py-1.5 px-2 leading-snug">
                <div className="text-[9px] font-bold tracking-wide uppercase">
                  {passbook.account.productName} • AGENCIA {passbook.account.agency} • PÁG.{' '}
                  {activePageData.pageNumber} DE {passbook.totalPages}
                </div>
                <div className="text-[8.5px] opacity-90">
                  SÍRVASE VERIFICAR QUE LAS TRANSACCIONES ESTÉN CORRECTAS.
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
