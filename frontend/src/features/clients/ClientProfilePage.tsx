import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useClient360 } from './hooks/useClient360';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { StatusChangeDialog, type StatusOption } from '@/components/shared/StatusChangeDialog';
import { ClientWizardDialog } from './components/ClientWizardDialog';
import { AccountOpenDialog } from '@/features/accounts/components/AccountOpenDialog';
import { AccountStatementDialog } from '@/features/accounts/components/AccountStatementDialog';
import { TransactionVoucherModal } from '@/features/movements/components/TransactionVoucherModal';
import { useClients } from './hooks/useClients';
import { useAuthStore } from '@/stores/auth.store';
import { useUiStore } from '@/stores/ui.store';
import { toast } from '@/stores/toast.store';
import { formatCurrency, getUserRoleName } from '@/lib/utils';
import { formatEcuadorDate, formatEcuadorDateTime } from '@/utils/date';
import type { ClientStatus, Movement, TransactionVoucher } from '@/types';
import api from '@/lib/axios';
import {
  ArrowLeft,
  User,
  Wallet,
  ArrowRightLeft,
  FileText,
  ShieldAlert,
  Calendar,
  MapPin,
  Plus,
  Pencil,
  ArrowUpRight,
  ArrowDownLeft,
  Receipt,
  ShieldCheck,
} from 'lucide-react';

export default function ClientProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const roleName = getUserRoleName(user);
  const isAdmin = roleName === 'ADMIN';
  const canOperateCash = roleName === 'ADMIN' || roleName === 'CASHIER';

  const { client, isLoading, error, refetch } = useClient360(id);
  const { updateClient, updateClientStatus, isSubmitting } = useClients();

  const [activeTab, setActiveTab] = useState<
    'accounts' | 'movements' | 'dossier' | 'documents' | 'audit'
  >('accounts');
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);

  const [statementAccountId, setStatementAccountId] = useState<string | null>(null);
  const [isStatementOpen, setIsStatementOpen] = useState(false);
  const [selectedVoucher, setSelectedVoucher] = useState<TransactionVoucher | null>(null);
  const [isVoucherOpen, setIsVoucherOpen] = useState(false);

  const handleOpenStatement = (accId: string) => {
    setStatementAccountId(accId);
    setIsStatementOpen(true);
  };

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
          <p className="text-xs text-slate-500 font-medium">
            Cargando expediente 360° del socio...
          </p>
        </div>
      </div>
    );
  }

  if (error || !client) {
    return (
      <div className="p-8 text-center space-y-4 max-w-md mx-auto">
        <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Socio no encontrado
        </h2>
        <p className="text-xs text-slate-500">
          {error || 'El socio solicitado no existe en el sistema.'}
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate('/app/clients')}
          className="gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a la lista
        </Button>
      </div>
    );
  }

  const handleEditSubmit = async (values: Record<string, unknown>): Promise<boolean> => {
    const { data: updated, error: errMsg } = await updateClient(client.id, values);
    if (!updated) {
      toast.error(
        'No se pudo actualizar la ficha',
        errMsg || 'Revisa los datos ingresados.',
      );
      return false;
    }
    toast.success('¡Ficha Actualizada!', 'Los cambios del socio se guardaron exitosamente.');
    setIsEditOpen(false);
    await refetch();
    return true;
  };

  const handleStatusConfirm = async (
    nextStatus: string,
    reason: string,
  ): Promise<boolean> => {
    const { data: updated, error: errMsg } = await updateClientStatus(
      client.id,
      nextStatus as ClientStatus,
      reason,
    );
    if (!updated) {
      toast.error(
        'No se pudo cambiar el estado del socio',
        errMsg || 'Operación rechazada por reglas de dominio.',
      );
      return false;
    }
    toast.success('Estado actualizado', `El socio ahora se encuentra en estado ${nextStatus}.`);
    await refetch();
    return true;
  };

  const isClientActive = client.status === 'ACTIVE';
  const isLegal = client.personType === 'LEGAL';
  const totalSavings = Number(client.summary?.totalSavings || 0);
  const totalContributions = Number(client.summary?.totalContributions || 0);
  const hasOpenOrFundedAccounts = (client.accounts || []).some(
    (a) => a.status !== 'CLOSED' || Number(a.balance) !== 0,
  );

  const clientStatusOptions: StatusOption[] = [
    { value: 'ACTIVE', label: 'Activo' },
    { value: 'BLOCKED', label: 'Bloqueado (impide operar)' },
    { value: 'SUSPENDED', label: 'Suspendido (temporal)' },
    {
      value: 'INACTIVE',
      label: 'Inactivo (retiro definitivo)',
      disabled: hasOpenOrFundedAccounts,
      disabledReason: 'requiere todas las cuentas cerradas en $0.00',
    },
  ];

  const locationDisplay = [client.city, client.province].filter(Boolean).join(', ');
  const fullLocationDisplay = locationDisplay
    ? `${locationDisplay}${client.parish ? ` (${client.parish})` : ''}`
    : 'No registrada';

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => navigate('/app/clients')}
          className="flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-slate-400" />
          <span>Volver al Directorio de Socios</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsStatusOpen(true)}
              className="text-xs gap-1.5 h-8 font-medium"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Gestionar Estado
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsEditOpen(true)}
            className="text-xs gap-1.5 h-8 font-medium"
          >
            <Pencil className="w-3.5 h-3.5" />
            Editar Datos
          </Button>
          <Button
            size="sm"
            disabled={!isClientActive}
            title={
              !isClientActive
                ? 'Solo socios en estado ACTIVO pueden aperturar cuentas'
                : undefined
            }
            onClick={() => setIsAccountOpen(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5 h-8 font-semibold shadow-xs disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            Abrir Nueva Cuenta
          </Button>
        </div>
      </div>

      {/* Hero 360 Header */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-2xl p-6 lg:p-8 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white flex items-center justify-center font-bold text-xl shadow-md shadow-emerald-500/20 uppercase">
              {client.lastName?.[0]}
              {client.firstName?.[0]}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white uppercase">
                  {isLegal ? client.lastName : `${client.lastName} ${client.firstName}`}
                </h1>
                <Badge
                  variant="outline"
                  className="font-mono text-xs font-bold text-emerald-800 bg-emerald-50 border-emerald-200"
                >
                  {client.memberCode || 'S/N'}
                </Badge>
                <StatusBadge status={client.status} />
              </div>

              {isLegal && (
                <p className="text-xs text-slate-500 mt-1">
                  Rep. Legal:{' '}
                  <strong className="text-slate-700 dark:text-zinc-300">
                    {client.legalRepresentativeName || client.firstName}
                  </strong>
                  {client.tradeName ? ` • Nombre Comercial: ${client.tradeName}` : ''}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-2">
                <span className="flex items-center gap-1 font-mono">
                  <span className="text-slate-500 dark:text-zinc-400">
                    {client.identificationType}:
                  </span>
                  <strong className="text-slate-700 dark:text-zinc-300">
                    {client.identificationNumber}
                  </strong>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
                  <span>{locationDisplay || 'Ubicación no registrada'}</span>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    Afiliado:{' '}
                    {client.affiliationDate
                      ? formatEcuadorDate(client.affiliationDate)
                      : 'No registrada'}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-zinc-800 pt-4 lg:pt-0 lg:pl-8">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-800">
              <span className="text-[11px] font-semibold text-slate-400 block uppercase">
                Total Ahorrado
              </span>
              <span className="text-lg font-bold text-emerald-600 mt-0.5 block">
                {formatCurrency(totalSavings)}
              </span>
              <span className="text-[10px] text-slate-400">
                {client.summary?.activeAccountsCount ?? 0} cuenta(s) activa(s)
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-800">
              <span className="text-[11px] font-semibold text-slate-400 block uppercase">
                Aportaciones
              </span>
              <span className="text-lg font-bold text-slate-800 dark:text-zinc-200 mt-0.5 block">
                {formatCurrency(totalContributions)}
              </span>
              <span className="text-[10px] text-slate-400">Capital social en cuentas</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-800 col-span-2 sm:col-span-1">
              <span className="text-[11px] font-semibold text-slate-400 block uppercase">
                Agencia
              </span>
              <span className="text-sm font-bold text-slate-800 dark:text-zinc-200 mt-1 block">
                {client.agency || 'Matriz'}
              </span>
              <span className="text-[10px] text-emerald-600 font-medium">
                {client.memberType || 'ACTIVO'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-slate-200 dark:border-zinc-800 gap-6 text-xs font-bold overflow-x-auto">
        <button
          onClick={() => setActiveTab('accounts')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'accounts'
              ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Wallet className="w-4 h-4" />
          Cuentas y Productos ({client.accounts?.length || 0})
        </button>

        <button
          onClick={() => setActiveTab('movements')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'movements'
              ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ArrowRightLeft className="w-4 h-4" />
          Historial Transaccional
        </button>

        <button
          onClick={() => setActiveTab('dossier')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'dossier'
              ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <User className="w-4 h-4" />
          Expediente Completo
        </button>

        <button
          onClick={() => setActiveTab('documents')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'documents'
              ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileText className="w-4 h-4" />
          Documentos Digitales
        </button>

        <button
          onClick={() => setActiveTab('audit')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'audit'
              ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          Auditoría & Seguridad
        </button>
      </div>

      {/* TAB CONTENT: CUENTAS */}
      {activeTab === 'accounts' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
              Libretas de Ahorro y Cuentas Vinculadas
            </h2>
            <Button
              size="sm"
              disabled={!isClientActive}
              onClick={() => setIsAccountOpen(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5 h-8 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Aperturar Cuenta
            </Button>
          </div>

          {client.accounts && client.accounts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {client.accounts.map((acc) => {
                const canTransactAccount =
                  canOperateCash && isClientActive && acc.status === 'ACTIVE';
                return (
                  <div
                    key={acc.id}
                    className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-2xl p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-4 gap-2">
                        <Badge
                          variant="outline"
                          className="text-xs font-semibold text-emerald-700 bg-emerald-50 border-emerald-200"
                        >
                          {acc.product?.name || 'Sin producto'}
                        </Badge>
                        <StatusBadge status={acc.status} />
                      </div>

                      <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        Número de Cuenta
                      </p>
                      <p className="font-mono text-base font-bold text-slate-900 dark:text-white tracking-wider mt-0.5">
                        {acc.accountNumber}
                      </p>

                      <div className="mt-5 p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-zinc-800">
                        <span className="text-[10px] uppercase font-semibold text-slate-400 block">
                          Saldo Disponible
                        </span>
                        <span className="text-2xl font-bold text-emerald-600 block mt-0.5">
                          {formatCurrency(acc.balance)}
                        </span>
                        <span className="text-[10px] text-slate-400 mt-1 block">
                          Tasa interés:{' '}
                          {Number(acc.interestRate || acc.product?.interestRate || 0).toFixed(2)}%
                          anual
                        </span>
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            navigate(`/app/accounts/${acc.id}`, {
                              state: { fromClientId: client.id },
                            })
                          }
                          className="text-xs text-emerald-600 hover:text-emerald-700 p-0 font-semibold flex items-center gap-1"
                        >
                          <span>Ficha</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenStatement(acc.id)}
                          className="text-xs text-slate-600 hover:text-emerald-700 p-0 font-semibold flex items-center gap-1"
                          title="Ver Estado de Cuenta Oficial"
                        >
                          <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Estado Cta.</span>
                        </Button>
                      </div>
                      {canOperateCash && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!canTransactAccount}
                          title={
                            !canTransactAccount
                              ? 'Solo cuentas y socios activos pueden operar en ventanilla'
                              : undefined
                          }
                          onClick={() => {
                            useUiStore.getState().setActiveModule('CAJAS');
                            navigate(
                              `/app/movements?account=${acc.accountNumber}&action=deposit`,
                            );
                          }}
                          className="text-[11px] h-7 px-2.5"
                        >
                          Operar
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white dark:bg-zinc-900 border border-dashed border-slate-200 rounded-2xl p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <Wallet className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
                El socio no tiene cuentas registradas
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Apertura una libreta de ahorros o cuenta de aportaciones en $0.00 y luego registra
                el primer depósito en Ventanilla de Caja.
              </p>
              <Button
                size="sm"
                disabled={!isClientActive}
                onClick={() => setIsAccountOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Aperturar Primera Cuenta
              </Button>
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: MOVIMIENTOS */}
      {activeTab === 'movements' && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
              Últimas Transacciones en Ventanilla
            </h3>
            <span className="text-xs text-slate-400">Consolidado de todas sus cuentas</span>
          </div>

          {client.recentMovements && client.recentMovements.length > 0 ? (
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-zinc-800/60 text-slate-500 font-semibold border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4">FECHA</th>
                  <th className="py-3 px-4">CUENTA</th>
                  <th className="py-3 px-4">TIPO</th>
                  <th className="py-3 px-4">MONTO</th>
                  <th className="py-3 px-4">OBSERVACIONES</th>
                  <th className="py-3 px-4 text-center">COMPROBANTE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {client.recentMovements.map((m: Movement) => (
                  <tr key={m.id} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4 text-slate-500">
                      {formatEcuadorDateTime(m.createdAt)}
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-slate-700 dark:text-zinc-300">
                      {m.account?.accountNumber || 'Cuenta'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full text-[10px] ${
                          m.type === 'DEPOSIT' || m.type === 'LOAN_DISBURSEMENT'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {m.type === 'DEPOSIT' || m.type === 'LOAN_DISBURSEMENT' ? (
                          <ArrowDownLeft className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <ArrowUpRight className="w-3 h-3 text-rose-600" />
                        )}
                        {m.type === 'LOAN_DISBURSEMENT'
                          ? 'Desembolso'
                          : m.type === 'LOAN_PAYMENT'
                            ? 'Pago Cuota'
                            : m.type === 'DEPOSIT'
                              ? 'Depósito'
                              : 'Retiro'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                      {formatCurrency(m.amount)}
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
                ))}
              </tbody>
            </table>
          ) : (
            <div className="p-8 text-center text-xs text-slate-400">
              No hay movimientos registrados para este socio aún.
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: EXPEDIENTE COMPLETO */}
      {activeTab === 'dossier' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {isLegal ? 'Información Corporativa y Representante' : 'Información Personal y Civil'}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">Tipo de Persona</span>
                <strong className="text-slate-700">
                  {isLegal ? 'Persona Jurídica' : 'Persona Natural'}
                </strong>
              </div>
              {isLegal ? (
                <>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-400">Razón Social</span>
                    <strong className="text-slate-700">{client.lastName}</strong>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-400">Nombre Comercial</span>
                    <strong className="text-slate-700">
                      {client.tradeName || 'No registrado'}
                    </strong>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-400">Representante Legal</span>
                    <strong className="text-slate-700">
                      {client.legalRepresentativeName || client.firstName}
                    </strong>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-400">Cédula del Representante</span>
                    <strong className="text-slate-700 font-mono">
                      {client.legalRepresentativeId || 'No registrada'}
                    </strong>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-400">Apellidos y Nombres</span>
                    <strong className="text-slate-700">
                      {client.lastName} {client.firstName}
                    </strong>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-400">Género / Estado Civil</span>
                    <strong className="text-slate-700">
                      {[client.gender, client.maritalStatus].filter(Boolean).join(' • ') ||
                        'No registrado'}
                    </strong>
                  </div>
                </>
              )}
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">Identificación</span>
                <strong className="text-slate-700 font-mono">
                  {client.identificationType}: {client.identificationNumber}
                </strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">
                  {isLegal ? 'Fecha de Constitución' : 'Fecha de Nacimiento'}
                </span>
                <strong className="text-slate-700">
                  {client.birthDate ? formatEcuadorDate(client.birthDate) : 'No especificada'}
                </strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">Nacionalidad</span>
                <strong className="text-slate-700">
                  {client.nationality || 'No registrada'}
                </strong>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Contacto y Domicilio
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">Teléfono Principal</span>
                <strong className="text-slate-700">{client.phone || 'No registrado'}</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">Teléfono Secundario</span>
                <strong className="text-slate-700">
                  {client.secondaryPhone || 'No registrado'}
                </strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">Correo Electrónico</span>
                <strong className="text-slate-700">{client.email || 'No registrado'}</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">Ubicación Territorial</span>
                <strong className="text-slate-700">{fullLocationDisplay}</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">Dirección</span>
                <strong className="text-slate-700">{client.address || 'No especificada'}</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">Referencia</span>
                <strong className="text-slate-700">
                  {client.addressReference || 'Sin referencia'}
                </strong>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Información Socioeconómica
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">Ocupación / Actividad</span>
                <strong className="text-slate-700">
                  {client.occupation || client.economicActivity || 'No registrada'}
                </strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">Profesión</span>
                <strong className="text-slate-700">{client.profession || 'No registrada'}</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">Empresa / Empleador</span>
                <strong className="text-slate-700">
                  {client.employerCompany || 'No registrada'}
                </strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">Ingresos Mensuales Estimados</span>
                <strong className="text-emerald-600 font-bold">
                  {client.monthlyIncome !== null && client.monthlyIncome !== undefined
                    ? formatCurrency(client.monthlyIncome)
                    : 'No declarado'}
                </strong>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Contacto de Emergencia / Referencia
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">Nombres</span>
                <strong className="text-slate-700">
                  {client.emergencyContactName || 'No registrado'}
                </strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">Parentesco</span>
                <strong className="text-slate-700">
                  {client.emergencyContactRelationship || 'No registrado'}
                </strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-400">Teléfono</span>
                <strong className="text-slate-700">
                  {client.emergencyContactPhone || 'No registrado'}
                </strong>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB CONTENT: DOCUMENTOS DIGITALES (Honest empty/unimplemented state — no fabricated KYC badges) */}
      {activeTab === 'documents' && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-2xl p-8 shadow-xs text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-500 flex items-center justify-center mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
            Sin documentos digitales cargados
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            El gestor documental KYC (cédula escaneada, planilla de servicios básicos y contrato
            de adhesión firmado) aún no está habilitado en el backend. Por seguridad normativa no se
            muestran validaciones simuladas.
          </p>
        </div>
      )}

      {/* TAB CONTENT: AUDITORÍA */}
      {activeTab === 'audit' && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
              Registro de Seguridad y Auditoría
            </h3>
            {isAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsStatusOpen(true)}
                className="text-xs h-8"
              >
                Cambiar Estado
              </Button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-zinc-800 space-y-2">
              <span className="text-slate-400 block">Estado Actual del Socio</span>
              <div>
                <StatusBadge status={client.status} />
              </div>
              <p className="text-slate-500 text-[11px] pt-1">
                {client.statusReason ||
                  (isClientActive
                    ? 'Expediente habilitado para aperturas y operaciones.'
                    : 'Sin motivo registrado.')}
              </p>
              {client.statusChangedAt && (
                <p className="text-[11px] text-slate-400">
                  Último cambio de estado: {formatEcuadorDateTime(client.statusChangedAt)}
                </p>
              )}
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-zinc-800 space-y-2">
              <span className="text-slate-400 block">Fechas Clave de Auditoría</span>
              <p className="text-slate-700 dark:text-zinc-300">
                <strong>Registro Inicial:</strong> {formatEcuadorDateTime(client.createdAt)}
              </p>
              <p className="text-slate-700 dark:text-zinc-300">
                <strong>Última Modificación:</strong> {formatEcuadorDateTime(client.updatedAt)}
              </p>
            </div>
          </div>
        </div>
      )}

      <ClientWizardDialog
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        client={client}
        onSubmit={handleEditSubmit}
        isLoading={isSubmitting}
      />

      <StatusChangeDialog
        open={isStatusOpen}
        onOpenChange={setIsStatusOpen}
        title="Gestionar Estado del Socio"
        description={`Socio: ${client.lastName} ${client.firstName} (${client.memberCode || client.identificationNumber})`}
        currentStatus={client.status}
        options={clientStatusOptions}
        isLoading={isSubmitting}
        onConfirm={handleStatusConfirm}
      />

      <AccountOpenDialog
        open={isAccountOpen}
        onOpenChange={setIsAccountOpen}
        preselectedClient={client}
        onSuccess={() => {
          setIsAccountOpen(false);
          void refetch();
        }}
      />

      {statementAccountId && (
        <AccountStatementDialog
          open={isStatementOpen}
          onOpenChange={setIsStatementOpen}
          accountId={statementAccountId}
        />
      )}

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
