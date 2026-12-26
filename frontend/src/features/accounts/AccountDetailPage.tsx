import { useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useAccountDetail } from './hooks/useAccountDetail';
import { useAccounts } from './hooks/useAccounts';
import { buildAccountStatusOptions } from './accountStatusOptions';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { StatusChangeDialog } from '@/components/shared/StatusChangeDialog';
import {
  ArrowLeft,
  Wallet,
  User,
  ArrowDownLeft,
  ArrowUpRight,
  ShieldAlert,
  ShieldCheck,
  Copy,
  Check,
  FileText,
  Calendar,
  Building,
  Users,
  Receipt,
  BookOpen,
} from 'lucide-react';
import { AccountStatementDialog } from './components/AccountStatementDialog';
import { AccountPassbookDialog } from './components/AccountPassbookDialog';
import { TransactionVoucherModal } from '@/features/movements/components/TransactionVoucherModal';
import { useAuthStore } from '@/stores/auth.store';
import { useUiStore } from '@/stores/ui.store';
import { toast } from '@/stores/toast.store';
import { formatCurrency, getUserRoleName } from '@/lib/utils';
import { formatEcuadorDate, formatEcuadorDateTime } from '@/utils/date';
import type { AccountStatus, Movement, TransactionVoucher } from '@/types';
import api from '@/lib/axios';

export default function AccountDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const fromClientId = (location.state as { fromClientId?: string } | null)
    ?.fromClientId;
  const user = useAuthStore((state) => state.user);
  const roleName = getUserRoleName(user);
  const isAdmin = roleName === 'ADMIN';
  const canOperateCash = roleName === 'ADMIN' || roleName === 'CASHIER';

  const { account, isLoading, error, refetch } = useAccountDetail(id);
  const { updateAccountStatus, isSubmitting } = useAccounts();

  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'movements' | 'beneficiaries' | 'accounting'>(
    'movements',
  );
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [isStatementOpen, setIsStatementOpen] = useState(false);
  const [isPassbookOpen, setIsPassbookOpen] = useState(false);
  const [selectedVoucher, setSelectedVoucher] = useState<TransactionVoucher | null>(null);
  const [isVoucherOpen, setIsVoucherOpen] = useState(false);

  const handleOpenVoucher = async (movementId: string) => {
    try {
      const response = await api.get<TransactionVoucher>(`/movements/${movementId}/voucher`);
      setSelectedVoucher(response.data);
      setIsVoucherOpen(true);
    } catch {
      toast.error(
        'Error al cargar comprobante',
        'No se pudo obtener el comprobante de esta transacción.',
      );
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-500 font-medium">Cargando ficha de la cuenta...</p>
        </div>
      </div>
    );
  }

  if (error || !account) {
    return (
      <div className="p-8 text-center space-y-4 max-w-md mx-auto">
        <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Cuenta no encontrada</h2>
        <p className="text-xs text-slate-500">
          {error || 'La cuenta solicitada no existe en el sistema.'}
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate('/app/accounts')}
          className="gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a Cuentas
        </Button>
      </div>
    );
  }

  const handleCopyAccount = () => {
    void navigator.clipboard.writeText(account.accountNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleConfirmStatus = async (
    nextStatus: string,
    reason: string,
  ): Promise<boolean> => {
    const { data: updated, error: errMsg } = await updateAccountStatus(
      account.id,
      nextStatus as AccountStatus,
      reason,
    );
    if (!updated) {
      toast.error(
        'No se pudo cambiar el estado',
        errMsg || 'Operación rechazada por el servidor.',
      );
      return false;
    }
    toast.success('Estado actualizado', `La cuenta pasó a estado ${nextStatus}.`);
    await refetch();
    return true;
  };

  const handleGoVentanilla = (action: 'deposit' | 'withdrawal') => {
    useUiStore.getState().setActiveModule('CAJAS');
    navigate(`/app/movements?account=${account.accountNumber}&action=${action}`);
  };

  const isAccountActive = account.status === 'ACTIVE';
  const isClientActive = !account.client || account.client.status === 'ACTIVE';
  const canDeposit = canOperateCash && isAccountActive && isClientActive;
  const withdrawalBlockedByProduct =
    account.product?.type === 'CONTRIBUTION' || account.product?.type === 'TERM_DEPOSIT';
  const canWithdraw = canDeposit && !withdrawalBlockedByProduct;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() =>
            navigate(fromClientId ? `/app/clients/${fromClientId}` : '/app/accounts')
          }
          className="flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-slate-400" />
          <span>
            {fromClientId
              ? 'Volver a la Ficha 360° del Socio'
              : 'Volver al Listado de Cuentas'}
          </span>
        </button>

        <div className="flex items-center gap-2">
          {isAdmin && account.status !== 'CLOSED' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsStatusOpen(true)}
              className="text-xs gap-1.5 h-8 font-semibold text-slate-700"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Gestionar Estado</span>
            </Button>
          )}
          {account.client && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/app/clients/${account.client?.id}`)}
              className="text-xs gap-1.5 h-8 font-semibold text-slate-700"
            >
              <User className="w-3.5 h-3.5 text-emerald-600" />
              <span>Ver Ficha 360° del Socio</span>
            </Button>
          )}
        </div>
      </div>

      {/* Main Account Financial Card */}
      <div className="bg-gradient-to-br from-slate-900 via-zinc-900 to-slate-950 text-white rounded-3xl p-8 shadow-xl border border-slate-800 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="text-xs uppercase font-bold text-emerald-400 tracking-wider">
                {account.product?.name || 'Sin producto'}
              </span>
              <StatusBadge status={account.status} />
            </div>

            {account.client && (
              <h2 className="text-xl font-bold text-white mb-3">
                {account.client.lastName} {account.client.firstName}
              </h2>
            )}

            <div className="flex items-center gap-2 font-mono text-sm text-slate-300">
              <span>N° {account.accountNumber}</span>
              <button
                onClick={handleCopyAccount}
                className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                title="Copiar número"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {account.statusReason && (
              <p className="text-[11px] text-amber-300 mt-2">
                Motivo de estado: {account.statusReason}
              </p>
            )}
          </div>

          <div className="text-left md:text-right">
            {(() => {
              const isContribution = account.product?.type === 'CONTRIBUTION';
              const isCapitalSavings = account.product?.code === 'AH-BASICA';
              const accountingBalance = Number(account.balance || 0);
              const rawBlocked =
                account.blockedBalance !== undefined
                  ? Number(account.blockedBalance)
                  : isContribution
                  ? accountingBalance
                  : isCapitalSavings
                  ? Math.min(
                      accountingBalance,
                      Math.max(
                        Number(account.product?.minBalance || 0),
                        Number(account.openingAmount || 0),
                      ),
                    )
                  : 0;
              const availableBalance =
                account.availableBalance !== undefined
                  ? Number(account.availableBalance)
                  : Math.max(0, accountingBalance - rawBlocked);

              return (
                <>
                  <span className="text-xs uppercase font-medium text-slate-400 block tracking-wider">
                    Saldo Disponible
                  </span>
                  <div className="text-3xl lg:text-4xl font-extrabold text-white tracking-tight mt-1">
                    {formatCurrency(availableBalance)}
                  </div>
                  <div className="mt-2 flex flex-wrap md:justify-end items-center gap-2 text-[11px]">
                    <span className="text-slate-300 font-medium">
                      Contable:{' '}
                      <strong className="text-white font-mono">
                        {formatCurrency(accountingBalance)}
                      </strong>
                    </span>
                    {rawBlocked > 0 && (
                      <Badge
                        variant="outline"
                        className="border-amber-400/50 bg-amber-500/15 text-amber-200 text-[10px] font-semibold"
                      >
                        Bloqueado: {formatCurrency(rawBlocked)}
                      </Badge>
                    )}
                  </div>
                  <span className="text-xs text-emerald-400 font-semibold block mt-1.5">
                    Tasa:{' '}
                    {Number(
                      account.interestRate || account.product?.interestRate || 0,
                    ).toFixed(2)}
                    % anual
                  </span>
                  {rawBlocked > 0 && (
                    <span className="text-[10px] text-slate-400 block mt-0.5">
                      {isContribution
                        ? 'Capital social bloqueado hasta cierre de cuenta (CUC 3103)'
                        : 'Depósito de apertura bloqueado hasta cierre de cuenta'}
                    </span>
                  )}
                </>
              );
            })()}
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 relative z-10">
          <div className="flex flex-wrap items-center gap-2">
            {canOperateCash && (
              <>
                <Button
                  disabled={!canDeposit}
                  onClick={() => handleGoVentanilla('deposit')}
                  title={
                    !canDeposit
                      ? 'Solo cuentas y socios activos pueden operar en ventanilla'
                      : undefined
                  }
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-9 px-4 gap-1.5 font-semibold disabled:opacity-40"
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  Depositar en Ventanilla
                </Button>
                <Button
                  variant="outline"
                  disabled={!canWithdraw}
                  onClick={() => handleGoVentanilla('withdrawal')}
                  title={
                    withdrawalBlockedByProduct
                      ? 'Este producto financiero no admite retiros libres en ventanilla'
                      : !canDeposit
                      ? 'Solo cuentas y socios activos pueden operar en ventanilla'
                      : undefined
                  }
                  className="border-white/20 bg-white/5 hover:bg-white/10 text-white text-xs h-9 px-4 gap-1.5 font-medium disabled:opacity-40"
                >
                  <ArrowUpRight className="w-4 h-4" />
                  Retirar en Ventanilla
                </Button>
              </>
            )}
            <Button
              variant="outline"
              onClick={() => setIsStatementOpen(true)}
              className="border-emerald-500/50 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs h-9 px-4 gap-1.5 font-semibold"
            >
              <Receipt className="w-4 h-4 text-emerald-400" />
              Estado de Cuenta
            </Button>
            <Button
              variant="outline"
              onClick={() => setIsPassbookOpen(true)}
              className="border-sky-500/50 bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 text-xs h-9 px-4 gap-1.5 font-semibold"
            >
              <BookOpen className="w-4 h-4 text-sky-400" />
              Libreta de Ahorros
            </Button>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-400 font-medium">
            <span className="flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5" />
              Agencia {account.agency || 'Matriz'}
            </span>
            <span>•</span>
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              Apertura: {formatEcuadorDate(account.openedAt)}
            </span>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-slate-200 dark:border-zinc-800 gap-6 text-xs font-bold">
        <button
          onClick={() => setActiveTab('movements')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-all ${
            activeTab === 'movements'
              ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Wallet className="w-4 h-4" />
          Historial de Movimientos ({account.movements?.length || 0})
        </button>

        <button
          onClick={() => setActiveTab('beneficiaries')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-all ${
            activeTab === 'beneficiaries'
              ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users className="w-4 h-4" />
          Beneficiarios Designados ({account.beneficiaries?.length || 0})
        </button>

        <button
          onClick={() => setActiveTab('accounting')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-all ${
            activeTab === 'accounting'
              ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileText className="w-4 h-4" />
          Configuración Contable
        </button>
      </div>

      {/* TAB CONTENT: MOVIMIENTOS */}
      {activeTab === 'movements' && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
                Extracto de Movimientos
              </h3>
              <span className="text-xs text-slate-500 dark:text-zinc-400">
                Últimos movimientos registrados en ventanilla
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsStatementOpen(true)}
              className="text-xs gap-1.5 h-8 font-semibold text-emerald-700 bg-emerald-50/50 hover:bg-emerald-50 border-emerald-200"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Ver Estado de Cuenta Completo</span>
            </Button>
          </div>

          {account.movements && account.movements.length > 0 ? (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-zinc-800/60 text-slate-500 font-semibold border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4">FECHA Y HORA</th>
                  <th className="py-3 px-4">TIPO</th>
                  <th className="py-3 px-4">MONTO</th>
                  <th className="py-3 px-4">OPERADOR</th>
                  <th className="py-3 px-4">DETALLE</th>
                  <th className="py-3 px-4 text-center">COMPROBANTE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {account.movements.map((m: Movement) => {
                  const isCredit = m.type === 'DEPOSIT' || m.type === 'LOAN_DISBURSEMENT';
                  const typeLabel =
                    m.type === 'LOAN_DISBURSEMENT'
                      ? 'Desembolso'
                      : m.type === 'LOAN_PAYMENT'
                        ? 'Pago Cuota'
                        : m.type === 'DEPOSIT'
                          ? 'Depósito'
                          : 'Retiro';
                  return (
                  <tr key={m.id} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4 text-slate-500">
                      {formatEcuadorDateTime(m.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full text-[10px] ${
                          isCredit
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <ArrowUpRight className="w-3 h-3 text-rose-600" />
                        )}
                        {typeLabel}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                      {formatCurrency(m.amount)}
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-medium">
                      {m.user ? `${m.user.lastName} ${m.user.firstName}` : 'Caja'}
                    </td>
                    <td className="py-3 px-4 text-slate-500">
                      {m.observations || 'Sin observaciones'}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenVoucher(m.id)}
                        className="h-7 px-2 text-xs text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 font-semibold gap-1"
                        title="Ver comprobante de esta operación"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>Comprobante</span>
                      </Button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="p-8 text-center text-xs text-slate-400">
              No hay movimientos registrados en esta cuenta todavía.
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: BENEFICIARIOS */}
      {activeTab === 'beneficiaries' && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
                Beneficiarios Registrados en Caso de Fallecimiento
              </h3>
              <p className="text-xs text-slate-400">
                Distribución porcentual legal de los fondos de la cuenta.
              </p>
            </div>
          </div>

          {account.beneficiaries && account.beneficiaries.length > 0 ? (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4">BENEFICIARIO</th>
                    <th className="py-3 px-4">IDENTIFICACIÓN</th>
                    <th className="py-3 px-4">PARENTESCO</th>
                    <th className="py-3 px-4 text-right">PORCENTAJE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {account.beneficiaries.map((b) => (
                    <tr key={b.id}>
                      <td className="py-3 px-4 font-bold text-slate-800">{b.fullName}</td>
                      <td className="py-3 px-4 font-mono text-slate-500">
                        {b.identificationNumber || 'N/A'}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{b.relationship}</td>
                      <td className="py-3 px-4 font-bold text-emerald-600 text-right">
                        {Number(b.percentage)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
              No se han registrado beneficiarios en esta cuenta.
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: CONFIGURACIÓN CONTABLE */}
      {activeTab === 'accounting' && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-2xl p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
              Parametrización Contable del Producto
            </h3>
            <p className="text-xs text-slate-400">
              Heredada del catálogo del producto financiero {account.product?.code || 'N/A'}.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-zinc-800 space-y-1">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">
                Cuenta Contable Principal
              </span>
              <strong className="text-slate-800 dark:text-zinc-100 font-mono block">
                {account.product?.accountingAccount || 'Sin parametrizar'}
              </strong>
              <span className="text-[10px] text-slate-400">
                Mín. apertura: {formatCurrency(account.product?.minOpeningAmount)} • Saldo mín.:{' '}
                {formatCurrency(account.product?.minBalance)}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-zinc-800 space-y-1">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">
                Cuenta de Intereses (Gasto)
              </span>
              <strong className="text-slate-800 dark:text-zinc-100 font-mono block">
                {account.product?.accountingInterest || 'No aplica / Sin parametrizar'}
              </strong>
              <span className="text-[10px] text-slate-400">
                Periodicidad: {account.product?.interestPeriodicity || 'N/A'}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-zinc-800 space-y-1">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">
                Cuenta de Caja Asociada
              </span>
              <strong className="text-slate-800 dark:text-zinc-100 font-mono block">
                {account.product?.accountingCash || 'Sin parametrizar'}
              </strong>
              <span className="text-[10px] text-slate-400">Flujo de ventanilla</span>
            </div>
          </div>
        </div>
      )}

      <StatusChangeDialog
        open={isStatusOpen}
        onOpenChange={setIsStatusOpen}
        title="Gestionar Estado de Cuenta"
        description={`Cuenta N° ${account.accountNumber}`}
        currentStatus={account.status}
        options={buildAccountStatusOptions(account)}
        isLoading={isSubmitting}
        onConfirm={handleConfirmStatus}
      />

      <AccountStatementDialog
        open={isStatementOpen}
        onOpenChange={setIsStatementOpen}
        accountId={account.id}
      />

      <AccountPassbookDialog
        open={isPassbookOpen}
        onOpenChange={setIsPassbookOpen}
        accountId={account.id}
      />

      {selectedVoucher && (
        <TransactionVoucherModal
          open={isVoucherOpen}
          onOpenChange={setIsVoucherOpen}
          voucher={selectedVoucher}
        />
      )}
    </div>
  );
}
