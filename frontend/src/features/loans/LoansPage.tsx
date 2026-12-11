import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Banknote,
  Calculator,
  Clock,
  Eye,
  Plus,
  Search,
  Wallet,
} from 'lucide-react';
import { useLoans } from './hooks/useLoans';
import type { LoanStatus } from '@/types/loan';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useDebounce } from '@/hooks/useDebounce';
import { formatCurrency } from '@/lib/utils';
import { toast } from '@/stores/toast.store';

export const LOAN_STATUS_META: Record<
  LoanStatus,
  { label: string; className: string }
> = {
  PENDING_APPROVAL: {
    label: 'Pendiente Aprobación',
    className: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  },
  APPROVED: {
    label: 'Aprobado',
    className: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
  },
  ACTIVE: {
    label: 'Vigente',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  },
  OVERDUE: {
    label: 'En Mora',
    className: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
  },
  PAID_OFF: {
    label: 'Cancelado',
    className: 'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
  },
  REJECTED: {
    label: 'Rechazado',
    className: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
  },
  CANCELLED: {
    label: 'Anulado',
    className: 'bg-zinc-100 text-zinc-500 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700',
  },
};

export default function LoansPage() {
  const navigate = useNavigate();
  const { loansData, isLoadingLoans, fetchLoans } = useLoans();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<LoanStatus | 'ALL'>('ALL');
  const debouncedSearch = useDebounce(search, 400);

  useEffect(() => {
    fetchLoans({
      page,
      limit: 10,
      search: debouncedSearch || undefined,
      status: statusFilter === 'ALL' ? '' : statusFilter,
    }).catch(() => {
      toast.error('No se pudo cargar la cartera de préstamos.');
    });
  }, [fetchLoans, page, debouncedSearch, statusFilter]);

  const summary = loansData?.summary;
  const loans = loansData?.data ?? [];
  const meta = loansData?.meta;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 flex items-center gap-2.5">
            <Banknote className="w-6 h-6 text-emerald-600" />
            Cartera de Préstamos
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Solicitudes de crédito, aprobaciones, desembolsos a cuenta y seguimiento de cartera.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            onClick={() => navigate('/app/loans/simulator')}
            className="rounded-lg"
          >
            <Calculator className="w-4 h-4 mr-2 text-slate-500" />
            Simulador
          </Button>
          <Button
            onClick={() => navigate('/app/loans/new')}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <Plus className="w-4 h-4 mr-2" />
            Nueva Solicitud
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Cartera Activa
            </span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-slate-900 dark:text-zinc-100">
            {formatCurrency(summary?.activePortfolioBalance ?? 0)}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {summary?.activeCount ?? 0} créditos vigentes
          </p>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Pendientes de Aprobación
            </span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-amber-600">
            {summary?.pendingApprovalCount ?? 0}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Solicitudes en revisión
          </p>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Créditos en Mora
            </span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-rose-600">
            {summary?.overdueCount ?? 0}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Requieren seguimiento
          </p>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Total Registros
            </span>
            <Banknote className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-slate-900 dark:text-zinc-100">
            {meta?.total ?? 0}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Según filtros aplicados
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Buscar por N° préstamo, socio o cédula..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9 rounded-lg"
          />
        </div>

        <Select
          value={statusFilter}
          onValueChange={(val) => {
            setStatusFilter(val as LoanStatus | 'ALL');
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-56 rounded-lg">
            <SelectValue placeholder="Filtrar por estado" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos los estados</SelectItem>
            <SelectItem value="PENDING_APPROVAL">Pendiente Aprobación</SelectItem>
            <SelectItem value="APPROVED">Aprobado (Por Desembolsar)</SelectItem>
            <SelectItem value="ACTIVE">Vigente</SelectItem>
            <SelectItem value="OVERDUE">En Mora</SelectItem>
            <SelectItem value="PAID_OFF">Cancelado</SelectItem>
            <SelectItem value="REJECTED">Rechazado</SelectItem>
            <SelectItem value="CANCELLED">Anulado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-zinc-800/70 border-b border-zinc-200 dark:border-zinc-800">
              <tr className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                <th className="py-3 px-4 text-left">N° Préstamo</th>
                <th className="py-3 px-4 text-left">Socio</th>
                <th className="py-3 px-4 text-left">Producto</th>
                <th className="py-3 px-4 text-right">Monto</th>
                <th className="py-3 px-4 text-right">Saldo Capital</th>
                <th className="py-3 px-4 text-center">Cuotas / Tasa</th>
                <th className="py-3 px-4 text-center">Estado</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {isLoadingLoans ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    Cargando cartera de préstamos...
                  </td>
                </tr>
              ) : loans.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    No se encontraron préstamos registrados.
                  </td>
                </tr>
              ) : (
                loans.map((loan) => {
                  const statusMeta = LOAN_STATUS_META[loan.status];
                  return (
                    <tr
                      key={loan.id}
                      onClick={() => navigate(`/app/loans/${loan.id}`)}
                      className="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 dark:text-zinc-100">
                        {loan.loanNumber}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 dark:text-zinc-100">
                          {loan.client.lastName} {loan.client.firstName}
                        </div>
                        <div className="text-xs font-mono text-slate-500">
                          {loan.client.identificationNumber}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 dark:text-zinc-300">
                        {loan.product.name}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-medium text-slate-900 dark:text-zinc-100">
                        {formatCurrency(loan.principalAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {formatCurrency(loan.outstandingPrincipal)}
                      </td>
                      <td className="py-3 px-4 text-center font-mono text-xs text-slate-600 dark:text-zinc-300">
                        {loan.termCount}c • {Number(loan.interestRate).toFixed(2)}%
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Badge variant="outline" className={statusMeta.className}>
                          {statusMeta.label}
                        </Badge>
                      </td>
                      <td
                        className="py-3 px-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/app/loans/${loan.id}`)}
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          Ver
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {meta && meta.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs text-slate-500">
            <span>
              Página {meta.page} de {meta.totalPages} ({meta.total} registros)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Siguiente
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
