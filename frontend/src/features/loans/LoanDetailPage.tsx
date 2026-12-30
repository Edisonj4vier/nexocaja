import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Printer,
  Send,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useLoans } from './hooks/useLoans';
import { LOAN_STATUS_META } from './loanStatusMeta';
import { getApiErrorMessage } from '@/lib/utils';
import type {
  InstallmentStatus,
  LoanDetail,
  LoanPaymentMethod,
  PaymentQuote,
} from '@/types/loan';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { downloadFile, formatCurrency, getUserRoleName } from '@/lib/utils';
import { printPdf } from '@/lib/print-pdf';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

const INSTALLMENT_STATUS_META: Record<
  InstallmentStatus,
  { label: string; className: string }
> = {
  PENDING: { label: 'Pendiente', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  PARTIAL: { label: 'Parcial', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  PAID: { label: 'Pagada', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  OVERDUE: { label: 'Vencida', className: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export default function LoanDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const roleName = getUserRoleName(user);
  const isAdmin = roleName === 'ADMIN';
  const canDisburse = roleName === 'ADMIN' || roleName === 'CASHIER';

  const {
    isSubmitting,
    isExporting,
    fetchLoanDetail,
    approveLoan,
    rejectLoan,
    cancelLoan,
    disburseLoan,
    exportLoanSchedule,
    fetchPaymentQuote,
    recordPayment,
    fetchPaymentVoucher,
  } = useLoans();

  const [loan, setLoan] = useState<LoanDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'schedule' | 'guarantors' | 'payments'>(
    'schedule',
  );

  // Reject Modal
  const [isRejectOpen, setIsRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // Disburse Modal
  const [isDisburseOpen, setIsDisburseOpen] = useState(false);
  const [disburseAccountId, setDisburseAccountId] = useState('');
  const [firstPaymentDate, setFirstPaymentDate] = useState('');
  const [disburseObs, setDisburseObs] = useState('');

  // Payment Modal
  const [isPayOpen, setIsPayOpen] = useState(false);
  const [paymentQuote, setPaymentQuote] = useState<PaymentQuote | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<LoanPaymentMethod>('CASH');
  const [paymentAccountId, setPaymentAccountId] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentObs, setPaymentObs] = useState('');

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const data = await fetchLoanDetail(id);
      setLoan(data);
      const defaultAcc =
        data.disbursementAccount?.id ||
        data.client.accounts?.find((a) => a.product?.type !== 'CONTRIBUTION')?.id ||
        '';
      setDisburseAccountId(defaultAcc);
      if (data.firstPaymentDate) {
        setFirstPaymentDate(data.firstPaymentDate.split('T')[0]);
      }
    } catch {
      toast.error('No se pudo cargar el detalle del préstamo.');
    } finally {
      setIsLoading(false);
    }
  }, [id, fetchLoanDetail]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleApprove = async () => {
    if (!loan) return;
    try {
      await approveLoan(loan.id);
      toast.success(`Préstamo ${loan.loanNumber} aprobado.`);
      await loadDetail();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Error al aprobar el préstamo.'));
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loan || !rejectReason.trim()) return;
    try {
      await rejectLoan(loan.id, rejectReason);
      toast.success(`Solicitud ${loan.loanNumber} rechazada.`);
      setIsRejectOpen(false);
      await loadDetail();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Error al rechazar.'));
    }
  };

  const handleCancel = async () => {
    if (!loan) return;
    try {
      await cancelLoan(loan.id);
      toast.success(`Solicitud ${loan.loanNumber} anulada.`);
      await loadDetail();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Error al anular.'));
    }
  };

  const handleDisburse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loan) return;
    if (!disburseAccountId) {
      toast.error('Selecciona la cuenta de ahorros donde acreditar el desembolso.');
      return;
    }
    try {
      await disburseLoan(loan.id, {
        disbursementAccountId: disburseAccountId,
        firstPaymentDate: firstPaymentDate || undefined,
        observations: disburseObs || undefined,
      });
      toast.success(
        `Préstamo ${loan.loanNumber} desembolsado y acreditado a la cuenta del socio.`,
      );
      setIsDisburseOpen(false);
      await loadDetail();
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Error al desembolsar.'));
    }
  };

  const handleExport = async (format: 'pdf' | 'xlsx') => {
    if (!loan) return;
    try {
      const blob = await exportLoanSchedule(loan.id, format);
      const mimeType =
        format === 'xlsx'
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : 'application/pdf';
      downloadFile(blob, `amortizacion-${loan.loanNumber}.${format}`, mimeType);
      toast.success(`Tabla exportada en ${format.toUpperCase()}.`);
    } catch {
      toast.error('Error al exportar tabla.');
    }
  };

  const openPaymentModal = async () => {
    if (!loan) return;
    try {
      const quote = await fetchPaymentQuote(loan.id);
      setPaymentQuote(quote);
      setPaymentAmount(String(quote.suggestedAmount.toFixed(2)));
      setPaymentMethod('CASH');
      setPaymentObs('');
      const defaultAcc =
        loan.disbursementAccount?.id ||
        (loan.client.accounts ?? []).find((a) => a.product?.type !== 'CONTRIBUTION')
          ?.id ||
        '';
      setPaymentAccountId(defaultAcc);
      setIsPayOpen(true);
    } catch {
      toast.error('No se pudo calcular el valor de la cuota.');
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loan) return;
    const numericAmount = Number(paymentAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error('Ingresa un monto válido mayor a $0.00.');
      return;
    }

    try {
      const created = await recordPayment(loan.id, {
        amount: numericAmount,
        paymentMethod,
        accountId: paymentMethod === 'ACCOUNT_DEBIT' ? paymentAccountId : undefined,
        observations: paymentObs || undefined,
      });
      toast.success(`Pago ${created.receiptNumber} registrado correctamente.`);
      const reminder = (created as { programmedSavingsReminder?: string }).programmedSavingsReminder;
      if (reminder) {
        toast.warning(reminder);
      }
      setIsPayOpen(false);
      await loadDetail();

      try {
        const pdfBlob = await fetchPaymentVoucher(loan.id, created.id);
        await printPdf(pdfBlob);
      } catch {
        // Voucher print is optional if popups are blocked
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Error al registrar el pago.'));
    }
  };

  const handlePrintVoucher = async (paymentId: string) => {
    if (!loan) return;
    try {
      const blob = await fetchPaymentVoucher(loan.id, paymentId);
      await printPdf(blob);
    } catch {
      toast.error('No se pudo generar el comprobante PDF.');
    }
  };

  if (isLoading) {
    return (
      <div className="py-12 text-center text-slate-500">
        Cargando detalle del préstamo...
      </div>
    );
  }

  if (!loan) {
    return (
      <div className="py-12 text-center text-slate-500">
        Préstamo no encontrado.
      </div>
    );
  }

  const statusMeta = LOAN_STATUS_META[loan.status];
  const paidPrincipal =
    Number(loan.principalAmount) - Number(loan.outstandingPrincipal);
  const progressPct =
    Number(loan.principalAmount) > 0
      ? Math.min(100, Math.round((paidPrincipal / Number(loan.principalAmount)) * 100))
      : 0;

  const eligibleAccounts = (loan.client.accounts ?? []).filter(
    (a) => a.status === 'ACTIVE' && a.product?.type !== 'CONTRIBUTION',
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/app/loans')}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-bold font-mono tracking-tight text-slate-900 dark:text-zinc-100">
                {loan.loanNumber}
              </h1>
              <Badge variant="outline" className={statusMeta.className}>
                {statusMeta.label}
              </Badge>
            </div>
            <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
              {loan.client.lastName} {loan.client.firstName} ({loan.client.identificationNumber}) •{' '}
              {loan.product.name}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            disabled={isExporting}
            onClick={() => handleExport('xlsx')}
          >
            <FileSpreadsheet className="w-4 h-4 mr-1.5 text-emerald-600" />
            Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={isExporting}
            onClick={() => handleExport('pdf')}
          >
            <Download className="w-4 h-4 mr-1.5 text-blue-600" />
            PDF
          </Button>

          {isAdmin && loan.status === 'PENDING_APPROVAL' && (
            <>
              <Button
                size="sm"
                disabled={isSubmitting}
                onClick={handleApprove}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <ShieldCheck className="w-4 h-4 mr-1.5" />
                Aprobar
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => setIsRejectOpen(true)}
                className="text-rose-600 border-rose-200 hover:bg-rose-50"
              >
                <XCircle className="w-4 h-4 mr-1.5" />
                Rechazar
              </Button>
            </>
          )}

          {canDisburse && loan.status === 'APPROVED' && (
            <Button
              size="sm"
              disabled={isSubmitting}
              onClick={() => setIsDisburseOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Send className="w-4 h-4 mr-1.5" />
              Desembolsar a Cuenta
            </Button>
          )}

          {canDisburse && (loan.status === 'ACTIVE' || loan.status === 'OVERDUE') && (
            <Button
              size="sm"
              disabled={isSubmitting}
              onClick={openPaymentModal}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <Banknote className="w-4 h-4 mr-1.5" />
              Cobrar Cuota
            </Button>
          )}

          {isAdmin &&
            (loan.status === 'PENDING_APPROVAL' || loan.status === 'APPROVED') && (
              <Button
                size="sm"
                variant="ghost"
                disabled={isSubmitting}
                onClick={handleCancel}
                className="text-slate-500"
              >
                Anular
              </Button>
            )}
        </div>
      </div>

      {/* Rejection alert */}
      {loan.status === 'REJECTED' && loan.rejectionReason && (
        <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl p-4 text-sm text-rose-700 dark:text-rose-300">
          <strong>Motivo de rechazo:</strong> {loan.rejectionReason}
        </div>
      )}

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
          <span className="text-xs text-slate-500">Capital Aprobado</span>
          <div className="mt-1 text-xl font-bold font-mono text-slate-900 dark:text-zinc-100">
            {formatCurrency(loan.principalAmount)}
          </div>
          <span className="text-[11px] text-slate-400">
            {loan.termCount} cuotas •{' '}
            {loan.amortizationMethod === 'FRENCH'
              ? 'Francés'
              : loan.amortizationMethod === 'FLAT'
              ? 'Interés Directo'
              : 'Alemán'}
          </span>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
          <span className="text-xs text-slate-500">Saldo Capital Pendiente</span>
          <div className="mt-1 text-xl font-bold font-mono text-emerald-600">
            {formatCurrency(loan.outstandingPrincipal)}
          </div>
          <div className="mt-2 h-1.5 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
          <span className="text-xs text-slate-500">Total Interés / Tasa</span>
          <div className="mt-1 text-xl font-bold font-mono text-amber-600">
            {formatCurrency(loan.totalInterest)}
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            {Number(loan.interestRate).toFixed(2)}% anual
          </span>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
          <span className="text-xs text-slate-500">Cuenta de Desembolso</span>
          <div className="mt-1 text-base font-bold font-mono text-slate-900 dark:text-zinc-100">
            {loan.disbursementAccount?.accountNumber ?? 'Sin asignar'}
          </div>
          <span className="text-[11px] text-slate-400">
            {loan.disbursedAt
              ? `Desembolsado: ${new Date(loan.disbursedAt).toLocaleDateString('es-EC')}`
              : 'Pendiente de desembolso'}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-zinc-200 dark:border-zinc-800">
        <button
          onClick={() => setActiveTab('schedule')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'schedule'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Tabla de Amortización ({loan.installments.length})
        </button>
        <button
          onClick={() => setActiveTab('guarantors')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'guarantors'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Garantes ({loan.guarantors.length})
        </button>
        <button
          onClick={() => setActiveTab('payments')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'payments'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Pagos ({loan.payments.length})
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'schedule' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs">
          {loan.installments.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              La tabla de amortización oficial se generará al momento de desembolsar el crédito.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-zinc-800/70 border-b border-zinc-200 dark:border-zinc-800">
                  <tr className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    <th className="py-2.5 px-4 text-center">N°</th>
                    <th className="py-2.5 px-4 text-left">Vencimiento</th>
                    <th className="py-2.5 px-4 text-right">Capital</th>
                    <th className="py-2.5 px-4 text-right">Interés</th>
                    <th className="py-2.5 px-4 text-right">AHPRO</th>
                    <th className="py-2.5 px-4 text-right">Cuota Variable</th>
                    <th className="py-2.5 px-4 text-right">Cuota Total</th>
                    <th className="py-2.5 px-4 text-right">Saldo</th>
                    <th className="py-2.5 px-4 text-center">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                  {loan.installments.map((inst) => {
                    const meta = INSTALLMENT_STATUS_META[inst.status];
                    // shortcut: derived from total minus components; add a DB column when payments/accounting track it separately.
                    const variableAmount = Math.max(
                      0,
                      Math.round(
                        (Number(inst.totalAmount) -
                          Number(inst.principalAmount) -
                          Number(inst.interestAmount) -
                          Number(inst.programmedSavingsAmount ?? 0)) *
                          100,
                      ) / 100,
                    );
                    return (
                      <tr key={inst.id}>
                        <td className="py-2.5 px-4 text-center font-mono text-xs">
                          {inst.installmentNumber}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs">
                          {new Date(inst.dueDate).toISOString().split('T')[0]}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono">
                          {formatCurrency(inst.principalAmount)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-amber-700 dark:text-amber-400">
                          {formatCurrency(inst.interestAmount)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-emerald-700 dark:text-emerald-400">
                          {formatCurrency(inst.programmedSavingsAmount ?? 0)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-sky-700 dark:text-sky-400">
                          {formatCurrency(variableAmount)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold">
                          {formatCurrency(inst.totalAmount)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-slate-500">
                          {formatCurrency(inst.remainingBalance)}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <Badge variant="outline" className={meta.className}>
                            {meta.label}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'guarantors' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 shadow-xs">
          {loan.guarantors.length === 0 ? (
            <p className="text-sm text-slate-500">No hay garantes registrados.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {loan.guarantors.map((g) => (
                <div
                  key={g.id}
                  className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-start gap-3"
                >
                  <Users className="w-5 h-5 text-emerald-600 mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-zinc-100">
                      {g.fullName}
                    </p>
                    <p className="text-xs font-mono text-slate-500">
                      CI/RUC: {g.identificationNumber} • {g.relationship}
                    </p>
                    {g.phone && (
                      <p className="text-xs text-slate-500 mt-0.5">Tel: {g.phone}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'payments' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs">
          {loan.payments.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              <Banknote className="w-8 h-8 mx-auto text-slate-400 mb-2" />
              No se han registrado pagos de cuotas para este préstamo aún.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-zinc-800/70 border-b border-zinc-200 dark:border-zinc-800">
                  <tr className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    <th className="py-2.5 px-4 text-left">N° Recibo</th>
                    <th className="py-2.5 px-4 text-left">Fecha</th>
                    <th className="py-2.5 px-4 text-left">Método</th>
                    <th className="py-2.5 px-4 text-right">Capital</th>
                    <th className="py-2.5 px-4 text-right">Interés</th>
                    <th className="py-2.5 px-4 text-right">Mora</th>
                    <th className="py-2.5 px-4 text-right">Total Pagado</th>
                    <th className="py-2.5 px-4 text-right">Comprobante</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                  {loan.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-4 font-mono text-xs font-semibold">
                        {p.receiptNumber}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs">
                        {new Date(p.paymentDate).toLocaleString('es-EC', {
                          timeZone: 'America/Guayaquil',
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </td>
                      <td className="py-2.5 px-4 text-xs">
                        <Badge variant="outline">
                          {p.paymentMethod === 'CASH'
                            ? 'Efectivo'
                            : 'Débito a Cuenta'}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono">
                        {formatCurrency(p.principalPaid)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-amber-700 dark:text-amber-400">
                        {formatCurrency(p.interestPaid)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-rose-600">
                        {formatCurrency(p.lateFeePaid)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-600">
                        {formatCurrency(p.totalAmount)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handlePrintVoucher(p.id)}
                        >
                          <Printer className="w-4 h-4 mr-1" />
                          PDF
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Payment Modal */}
      <Dialog open={isPayOpen} onOpenChange={setIsPayOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Cobrar Cuota — {loan.loanNumber}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRecordPayment} className="space-y-4 mt-2">
            {paymentQuote?.nextInstallment && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Próxima cuota:</span>
                  <span className="font-mono font-semibold">
                    #{paymentQuote.nextInstallment.installmentNumber} (Vence:{' '}
                    {paymentQuote.nextInstallment.dueDate})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Mora acumulada:</span>
                  <span className="font-mono font-semibold text-rose-600">
                    {formatCurrency(paymentQuote.totalLateFee)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-zinc-200 dark:border-zinc-700 pt-1.5">
                  <span className="font-semibold text-slate-700 dark:text-zinc-200">
                    Total sugerido al día:
                  </span>
                  <span className="font-mono font-bold text-emerald-600">
                    {formatCurrency(paymentQuote.suggestedAmount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Liquidación total crédito:</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPaymentAmount(String(paymentQuote.totalPayoffAmount.toFixed(2)))
                    }
                    className="font-mono font-semibold text-blue-600 hover:underline"
                  >
                    {formatCurrency(paymentQuote.totalPayoffAmount)} (usar)
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Método de Cobro</Label>
              <Select
                value={paymentMethod}
                onValueChange={(v) => setPaymentMethod(v as LoanPaymentMethod)}
              >
                <SelectTrigger className="rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">
                    Efectivo en Ventanilla (requiere Caja Abierta)
                  </SelectItem>
                  <SelectItem value="ACCOUNT_DEBIT">
                    Débito a Cuenta de Ahorros del Socio
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {paymentMethod === 'ACCOUNT_DEBIT' && (
              <div className="space-y-1.5">
                <Label>Cuenta de Ahorros a Debitar</Label>
                {eligibleAccounts.length === 0 ? (
                  <p className="text-xs text-rose-600">
                    El socio no posee cuentas de ahorro activas.
                  </p>
                ) : (
                  <Select
                    value={paymentAccountId}
                    onValueChange={setPaymentAccountId}
                  >
                    <SelectTrigger className="rounded-lg">
                      <SelectValue placeholder="Seleccionar cuenta..." />
                    </SelectTrigger>
                    <SelectContent>
                      {eligibleAccounts.map((acc) => (
                        <SelectItem key={acc.id} value={acc.id}>
                          {acc.accountNumber} — Saldo: {formatCurrency(acc.balance)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Monto a Pagar (USD)</Label>
              <CurrencyInput
                required
                className="rounded-lg"
                value={paymentAmount}
                onValueChange={(val) => setPaymentAmount(val === '' ? '' : String(val))}
              />
              <p className="text-[11px] text-slate-400">
                Prelación automática: 1. Mora → 2. Interés → 3. Capital.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>Observaciones (Opcional)</Label>
              <Input
                placeholder="Ej. Pago cuota puntual"
                value={paymentObs}
                onChange={(e) => setPaymentObs(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsPayOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={
                  isSubmitting ||
                  (paymentMethod === 'ACCOUNT_DEBIT' && eligibleAccounts.length === 0)
                }
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                {isSubmitting ? 'Registrando...' : 'Confirmar Cobro'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={isRejectOpen} onOpenChange={setIsRejectOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Rechazar Solicitud {loan.loanNumber}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleReject} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label>Motivo del Rechazo</Label>
              <Input
                required
                placeholder="Ej. Capacidad de pago insuficiente"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsRejectOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-rose-600 hover:bg-rose-700 text-white"
              >
                Confirmar Rechazo
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Disburse Dialog */}
      <Dialog open={isDisburseOpen} onOpenChange={setIsDisburseOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Desembolsar Préstamo {loan.loanNumber}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleDisburse} className="space-y-4 mt-2">
            <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs text-blue-800 dark:text-blue-200">
              Se acreditarán{' '}
              <strong className="font-mono">
                {formatCurrency(loan.principalAmount)}
              </strong>{' '}
              directamente en la cuenta de ahorros seleccionada y se generará la tabla de amortización oficial.
            </div>

            <div className="space-y-1.5">
              <Label>Cuenta de Ahorros a Acreditar</Label>
              {eligibleAccounts.length === 0 ? (
                <p className="text-xs text-rose-600">
                  El socio no posee cuentas de ahorro activas. Ábrele una cuenta en Atención al Cliente antes de desembolsar.
                </p>
              ) : (
                <Select
                  value={disburseAccountId}
                  onValueChange={setDisburseAccountId}
                >
                  <SelectTrigger className="rounded-lg">
                    <SelectValue placeholder="Seleccionar cuenta..." />
                  </SelectTrigger>
                  <SelectContent>
                    {eligibleAccounts.map((acc) => (
                      <SelectItem key={acc.id} value={acc.id}>
                        {acc.accountNumber} — {acc.product?.name} (Saldo:{' '}
                        {formatCurrency(acc.balance)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Fecha de Primer Pago (Opcional)</Label>
              <Input
                type="date"
                value={firstPaymentDate}
                onChange={(e) => setFirstPaymentDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Observaciones (Opcional)</Label>
              <Input
                placeholder="Nota de desembolso..."
                value={disburseObs}
                onChange={(e) => setDisburseObs(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDisburseOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || eligibleAccounts.length === 0}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                {isSubmitting ? 'Procesando...' : 'Confirmar Desembolso'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
