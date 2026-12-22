import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCircle2, ClipboardCheck, ArrowRight } from 'lucide-react';
import api from '@/lib/axios';
import { useAuthStore } from '@/stores/auth.store';
import { useUiStore } from '@/stores/ui.store';
import type { LoanListItem } from '@/types/loan';

const formatCurrency = (val: string | number) =>
  `$${Number(val || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export function NotificationBell() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();
  const { setActiveModule } = useUiStore();

  const roleName =
    typeof user?.role === 'string'
      ? user.role
      : (user?.role as { name?: string } | undefined)?.name || 'USUARIO';
  const isAdmin = roleName === 'ADMIN';

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<LoanListItem[]>([]);
  const [pendingCount, setPendingCount] = useState(0);

  const fetchPending = useCallback(async () => {
    if (!isAuthenticated || !isAdmin) return;
    try {
      const { data } = await api.get<{
        data: LoanListItem[];
        summary?: { pendingApprovalCount?: number };
      }>('/loans?status=PENDING_APPROVAL&limit=8');
      const list = data.data ?? [];
      setItems(list);
      setPendingCount(data.summary?.pendingApprovalCount ?? list.length);
    } catch {
      // silent background poll
    }
  }, [isAuthenticated, isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    fetchPending();
    const interval = setInterval(fetchPending, 45000);
    const onUpdated = () => fetchPending();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('nexocaja:approvals-updated', onUpdated);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearInterval(interval);
      window.removeEventListener('nexocaja:approvals-updated', onUpdated);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isAdmin, fetchPending]);

  if (!isAdmin) return null;

  const handleOpenApproval = (loanId?: string) => {
    setOpen(false);
    setActiveModule('APROBACIONES');
    navigate(loanId ? `/app/approvals?loanId=${loanId}` : '/app/approvals');
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) fetchPending();
        }}
        className="relative w-9 h-9 rounded-full flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
        title="Buzón de aprobaciones pendientes"
        aria-label="Buzón de notificaciones"
      >
        <Bell className="w-4 h-4" />
        {pendingCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
            {pendingCount > 99 ? '99+' : pendingCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Cerrar notificaciones"
            className="fixed inset-0 z-40 bg-transparent cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 mt-2 w-[320px] sm:w-[370px] z-50 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-emerald-600" />
                <span className="text-xs font-bold text-slate-900 dark:text-zinc-100">
                  Buzón de Aprobaciones
                </span>
              </div>
              <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-300 px-2 py-0.5 rounded-full">
                {pendingCount} {pendingCount === 1 ? 'pendiente' : 'pendientes'}
              </span>
            </div>

            {items.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500 space-y-1.5">
                <CheckCircle2 className="w-6 h-6 mx-auto text-emerald-500" />
                <p>No tienes créditos pendientes de aprobación.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-zinc-800 max-h-80 overflow-y-auto">
                {items.map((loan) => (
                  <button
                    key={loan.id}
                    type="button"
                    onClick={() => handleOpenApproval(loan.id)}
                    className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        {loan.loanNumber}
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-zinc-100">
                        {formatCurrency(loan.principalAmount)}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-800 dark:text-zinc-200 mt-0.5 truncate">
                      {loan.client.lastName} {loan.client.firstName}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {loan.product.name} • {loan.termCount} cuotas • Pendiente de aprobación
                    </p>
                  </button>
                ))}
              </div>
            )}

            <div className="px-4 py-2.5 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/80 flex justify-end">
              <button
                type="button"
                onClick={() => handleOpenApproval()}
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
              >
                Ir al Módulo de Aprobaciones
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
