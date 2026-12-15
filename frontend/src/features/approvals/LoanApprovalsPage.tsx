import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FileText,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import api from '@/lib/axios';
import { useLoans } from '@/features/loans/hooks/useLoans';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import type { LoanDetail, LoanListItem, LoanStatus } from '@/types/loan';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const formatCurrency = (val: string | number) =>
  `$${Number(val || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const STATUS_TABS: Array<{ key: LoanStatus; label: string }> = [
  { key: 'PENDING_APPROVAL', label: 'Pendientes' },
  { key: 'APPROVED', label: 'Aprobados' },
  { key: 'REJECTED', label: 'Rechazados' },
];

export default function LoanApprovalsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuthStore();
  const { fetchLoanDetail, approveLoan, rejectLoan, isSubmitting } = useLoans();

  const roleName =
    typeof user?.role === 'string'
      ? user.role
      : (user?.role as { name?: string } | undefined)?.name || 'USUARIO';
  const isAdmin = roleName === 'ADMIN';

  const [statusFilter, setStatusFilter] = useState<LoanStatus>('PENDING_APPROVAL');
  const [loans, setLoans] = useState<LoanListItem[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [isLoadingList, setIsLoadingList] = useState(false);

  const [selectedLoanId, setSelectedLoanId] = useState<string | null>(
    searchParams.get('loanId'),
  );
  const [selectedDetail, setSelectedDetail] = useState<LoanDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);

  const loadList = useCallback(async (status: LoanStatus) => {
    setIsLoadingList(true);
    try {
      const { data } = await api.get<{
        data: LoanListItem[];
        summary?: { pendingApprovalCount?: number };
      }>(`/loans?status=${status}&limit=50`);
      const items = data.data ?? [];
      setLoans(items);
      if (data.summary?.pendingApprovalCount !== undefined) {
        setPendingCount(data.summary.pendingApprovalCount);
      } else if (status === 'PENDING_APPROVAL') {
        setPendingCount(items.length);
      }
      return items;
    } catch {
      toast.error('No se pudieron cargar las solicitudes de crédito.');
      return [];
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  const loadDetail = useCallback(
    async (id: string) => {
      setIsLoadingDetail(true);
      setShowRejectBox(false);
      setRejectionReason('');
      try {
        const detail = await fetchLoanDetail(id);
        setSelectedDetail(detail);
      } catch {
        setSelectedDetail(null);
        toast.error('No se pudo cargar el expediente de la solicitud.');
      } finally {
        setIsLoadingDetail(false);
      }
    },
    [fetchLoanDetail],
  );

  // Sync URL ?loanId=...
  useEffect(() => {
    const paramLoanId = searchParams.get('loanId');
    if (paramLoanId) {
      setSelectedLoanId(paramLoanId);
      setStatusFilter('PENDING_APPROVAL');
    }
  }, [searchParams]);

  useEffect(() => {
    loadList(statusFilter).then((items) => {
      const paramId = searchParams.get('loanId');
      if (paramId) {
        loadDetail(paramId);
      } else if (items.length > 0 && !selectedLoanId) {
        setSelectedLoanId(items[0].id);
        loadDetail(items[0].id);
      } else if (items.length === 0) {
        setSelectedDetail(null);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleSelectLoan = (id: string) => {
    setSelectedLoanId(id);
    setSearchParams({ loanId: id });
    loadDetail(id);
  };

  const handleApprove = async () => {
    if (!selectedDetail) return;
    try {
      await approveLoan(selectedDetail.id);
      toast.success(
        `Crédito ${selectedDetail.loanNumber} aprobado correctamente.`,
      );
      window.dispatchEvent(new CustomEvent('nexocaja:approvals-updated'));
      setSelectedLoanId(null);
      setSearchParams({});
      const updated = await loadList(statusFilter);
      if (updated.length > 0) {
        handleSelectLoan(updated[0].id);
      } else {
        setSelectedDetail(null);
      }
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'No se pudo aprobar el crédito.';
      toast.error(message);
    }
  };

  const handleReject = async () => {
    if (!selectedDetail) return;
    if (rejectionReason.trim().length < 5) {
      toast.error('Ingresa un motivo de rechazo (mínimo 5 caracteres).');
      return;
    }
    try {
      await rejectLoan(selectedDetail.id, rejectionReason.trim());
      toast.success(`Solicitud ${selectedDetail.loanNumber} rechazada.`);
      window.dispatchEvent(new CustomEvent('nexocaja:approvals-updated'));
      setShowRejectBox(false);
      setRejectionReason('');
      setSelectedLoanId(null);
      setSearchParams({});
      const updated = await loadList(statusFilter);
      if (updated.length > 0) {
        handleSelectLoan(updated[0].id);
      } else {
        setSelectedDetail(null);
      }
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'No se pudo rechazar la solicitud.';
      toast.error(message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 flex items-center gap-2.5">
            <ClipboardCheck className="w-6 h-6 text-emerald-600" />
            Módulo de Aprobaciones de Crédito
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Evalúa expedientes pendientes, verifica garantes y emite resolución de aprobación o rechazo.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => loadList(statusFilter)}
          disabled={isLoadingList}
          className="rounded-lg self-start sm:self-auto"
        >
          <RefreshCw
            className={`w-4 h-4 mr-1.5 ${isLoadingList ? 'animate-spin' : ''}`}
          />
          Actualizar Bandeja
        </Button>
      </div>

      {/* Status Tabs */}
      <div className="flex items-center gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-2">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setSelectedLoanId(null);
                setSearchParams({});
                setStatusFilter(tab.key);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-800'
              }`}
            >
              <span>{tab.label}</span>
              {tab.key === 'PENDING_APPROVAL' && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  }`}
                >
                  {pendingCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left List */}
        <div className="lg:col-span-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs min-h-[520px] flex flex-col">
          <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Solicitudes ({loans.length})
            </span>
          </div>

          {isLoadingList && loans.length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-8 text-center text-xs text-slate-500">
              Cargando solicitudes...
            </div>
          ) : loans.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-xs text-slate-500 space-y-2">
              <Clock className="w-7 h-7 mx-auto text-slate-300" />
              <p>No hay solicitudes en este estado.</p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800 flex-1 max-h-[640px] overflow-y-auto">
              {loans.map((item) => {
                const isSelected = selectedLoanId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectLoan(item.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-l-4 border-emerald-600'
                        : 'hover:bg-slate-50 dark:hover:bg-zinc-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-zinc-100">
                        {item.loanNumber}
                      </span>
                      <span className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(item.principalAmount)}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-zinc-200 mt-1 truncate">
                      {item.client.lastName} {item.client.firstName}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                      <span>
                        {item.product.name} • {item.termCount} cuotas
                      </span>
                      <span className="font-mono">
                        {new Date(item.requestedAt).toISOString().split('T')[0]}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Detail & Decision Panel */}
        <div className="lg:col-span-8 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 shadow-xs min-h-[520px] flex flex-col">
          {isLoadingDetail ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
              Cargando expediente del crédito...
            </div>
          ) : !selectedDetail ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-sm text-slate-500 gap-2">
              <FileText className="w-8 h-8 text-slate-300" />
              <p>Selecciona una solicitud de la bandeja para evaluarla.</p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Top Dossier Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-lg font-bold font-mono text-slate-900 dark:text-zinc-100">
                      {selectedDetail.loanNumber}
                    </h2>
                    <Badge variant="outline" className="text-xs">
                      {selectedDetail.status === 'PENDING_APPROVAL'
                        ? 'Pendiente Aprobación'
                        : selectedDetail.status === 'APPROVED'
                          ? 'Aprobado'
                          : 'Rechazado'}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Solicitado el{' '}
                    {new Date(selectedDetail.requestedAt)
                      .toISOString()
                      .split('T')[0]}{' '}
                    • Línea: {selectedDetail.product.name}
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/app/loans/${selectedDetail.id}`)}
                  className="rounded-lg text-xs"
                >
                  <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                  Ver Expediente Completo
                </Button>
              </div>

              {/* Client Summary */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200/70 dark:border-zinc-800 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wide">
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                  Datos del Socio
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block">Nombre</span>
                    <span className="font-semibold text-slate-900 dark:text-zinc-100">
                      {selectedDetail.client.lastName}{' '}
                      {selectedDetail.client.firstName}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Identificación</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                      {selectedDetail.client.identificationNumber}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Aportaciones / Ingresos</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                      {formatCurrency(selectedDetail.client.totalContributions ?? 0)}{' '}
                      / {formatCurrency(selectedDetail.client.monthlyIncome ?? 0)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Financial Conditions */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <span className="text-[11px] text-slate-500 block">
                    Monto Solicitado
                  </span>
                  <span className="text-base font-bold font-mono text-slate-900 dark:text-zinc-100">
                    {formatCurrency(selectedDetail.principalAmount)}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <span className="text-[11px] text-slate-500 block">
                    Plazo / Frecuencia
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                    {selectedDetail.termCount} cuotas ({selectedDetail.frequency})
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <span className="text-[11px] text-slate-500 block">
                    Tasa / Sistema
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                    {Number(selectedDetail.interestRate).toFixed(2)}% •{' '}
                    {selectedDetail.amortizationMethod === 'FRENCH'
                      ? 'Francés'
                      : 'Alemán'}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <span className="text-[11px] text-slate-500 block">
                    Interés Proyectado
                  </span>
                  <span className="text-sm font-bold font-mono text-amber-700 dark:text-amber-400">
                    {formatCurrency(selectedDetail.totalInterest)}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <span className="text-[11px] text-slate-500 block">
                    Total a Pagar
                  </span>
                  <span className="text-sm font-bold font-mono text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(selectedDetail.totalPayable)}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <span className="text-[11px] text-slate-500 block">
                    Destino / Propósito
                  </span>
                  <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                    {selectedDetail.purpose || 'No especificado'}
                  </span>
                </div>
              </div>

              {/* Guarantors */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wide">
                  <Users className="w-4 h-4 text-emerald-600" />
                  Garantes ({selectedDetail.guarantors?.length ?? 0})
                </div>
                {!selectedDetail.guarantors?.length ? (
                  <p className="text-xs text-slate-500">
                    Sin garantes registrados para esta solicitud.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedDetail.guarantors.map((g, idx) => (
                      <div
                        key={g.id ?? idx}
                        className="p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs"
                      >
                        <p className="font-semibold text-slate-900 dark:text-zinc-100">
                          {g.fullName}
                        </p>
                        <p className="text-slate-500 font-mono">
                          CI: {g.identificationNumber} • {g.relationship}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Rejection reason if already rejected */}
              {selectedDetail.status === 'REJECTED' &&
                selectedDetail.rejectionReason && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block">Motivo de rechazo:</span>
                      <span>{selectedDetail.rejectionReason}</span>
                    </div>
                  </div>
                )}

              {/* Approval Decision Actions */}
              {selectedDetail.status === 'PENDING_APPROVAL' && isAdmin && (
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                  {showRejectBox && (
                    <div className="space-y-2 p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800">
                      <Label htmlFor="rejectionReason" className="text-xs">
                        Motivo de Rechazo
                      </Label>
                      <Input
                        id="rejectionReason"
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="Indica el motivo del rechazo..."
                        className="rounded-lg bg-white dark:bg-zinc-900"
                      />
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowRejectBox(false)}
                        >
                          Cancelar
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={isSubmitting}
                          onClick={handleReject}
                        >
                          Confirmar Rechazo
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2.5">
                    {!showRejectBox && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setShowRejectBox(true)}
                        disabled={isSubmitting}
                        className="border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 rounded-lg"
                      >
                        <XCircle className="w-4 h-4 mr-1.5" />
                        Rechazar Solicitud
                      </Button>
                    )}
                    <Button
                      type="button"
                      onClick={handleApprove}
                      disabled={isSubmitting}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
                    >
                      <CheckCircle2 className="w-4 h-4 mr-1.5" />
                      Aprobar Crédito
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
