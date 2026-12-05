import { useEffect, useState } from 'react';
import { useAccounts } from './hooks/useAccounts';
import type { Account, AccountStatus } from '@/types';
import { AccountsTable } from './components/AccountsTable';
import { AccountOpenDialog } from './components/AccountOpenDialog';
import { StatusChangeDialog, type StatusOption } from '@/components/shared/StatusChangeDialog';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { TableToolbar } from '@/components/shared/TableToolbar';
import { useDebounce } from '@/hooks/useDebounce';
import { downloadFile, getUserRoleName } from '@/lib/utils';
import { printPdf } from '@/lib/print-pdf';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';

export function buildAccountStatusOptions(account: Account | null): StatusOption[] {
  const hasBalance = Number(account?.balance ?? 0) !== 0;
  return [
    { value: 'ACTIVE', label: 'Activa' },
    { value: 'BLOCKED', label: 'Bloqueada (impide depósitos y retiros)' },
    { value: 'FROZEN', label: 'Congelada (retención judicial/administrativa)' },
    { value: 'INACTIVE', label: 'Inactiva' },
    {
      value: 'CLOSED',
      label: 'Cerrada (definitiva, irreversible)',
      disabled: hasBalance,
      disabledReason: 'requiere saldo $0.00',
    },
  ];
}

export default function AccountsPage() {
  const user = useAuthStore((state) => state.user);
  const isAdmin = getUserRoleName(user) === 'ADMIN';

  const {
    accounts,
    pagination,
    isLoading,
    isSubmitting,
    error,
    fetchAccounts,
    updateAccountStatus,
    exportAccounts,
  } = useAccounts();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusAccount, setStatusAccount] = useState<Account | null>(null);
  const [isStatusOpen, setIsStatusOpen] = useState(false);

  const debouncedSearch = useDebounce(search, 500);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleStartDateChange = (value: string) => {
    setStartDate(value);
    setPage(1);
  };

  const handleEndDateChange = (value: string) => {
    setEndDate(value);
    setPage(1);
  };

  const currentQuery = {
    page,
    search: debouncedSearch || undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  };

  useEffect(() => {
    fetchAccounts({
      page,
      search: debouncedSearch || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    });
  }, [fetchAccounts, page, debouncedSearch, startDate, endDate]);

  const handleManageStatus = (account: Account) => {
    setStatusAccount(account);
    setIsStatusOpen(true);
  };

  const handleConfirmStatus = async (
    nextStatus: string,
    reason: string,
  ): Promise<boolean> => {
    if (!statusAccount) return false;
    const { data: updated, error: errMsg } = await updateAccountStatus(
      statusAccount.id,
      nextStatus as AccountStatus,
      reason,
    );
    if (!updated) {
      toast.error(
        'No se pudo cambiar el estado de la cuenta',
        errMsg || 'Operación rechazada por el servidor.',
      );
      return false;
    }
    toast.success(
      'Estado de cuenta actualizado',
      `La cuenta ${statusAccount.accountNumber} pasó a estado ${nextStatus}.`,
    );
    await fetchAccounts(currentQuery);
    return true;
  };

  const handleExport = async (format: 'excel' | 'pdf') => {
    const blob = await exportAccounts(format, {
      search: debouncedSearch || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    });
    if (!blob) {
      toast.error('Error al exportar cuentas', 'No se pudo generar el documento solicitado.');
      return;
    }
    if (format === 'excel') {
      downloadFile(
        blob,
        'cuentas_nexocaja.xlsx',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
    } else {
      await printPdf(blob, 'cuentas_nexocaja.pdf');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Cuentas y Libretas Financieras
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            Administración de libretas de ahorro, cuentas por producto y estados financieros.
          </p>
        </div>
        <Button
          onClick={() => setIsCreateOpen(true)}
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs h-9 px-4 gap-1.5 shadow-xs"
        >
          <Plus className="w-4 h-4" /> Apertura de Cuenta
        </Button>
      </div>

      <TableToolbar
        search={search}
        onSearchChange={handleSearchChange}
        startDate={startDate}
        onStartDateChange={handleStartDateChange}
        endDate={endDate}
        onEndDateChange={handleEndDateChange}
        placeholder="Buscar por número de cuenta, cédula o nombres del socio..."
        onExportExcel={isAdmin ? () => handleExport('excel') : undefined}
        onExportPdf={isAdmin ? () => handleExport('pdf') : undefined}
        isExporting={isLoading}
      />

      {error && (
        <div className="bg-rose-50 text-rose-600 p-4 rounded-xl border border-rose-200 text-xs">
          {error}
        </div>
      )}

      {isLoading && !accounts.length ? (
        <div className="text-center text-slate-400 py-12 text-xs">
          Cargando cuentas...
        </div>
      ) : (
        <AccountsTable
          data={accounts}
          onManageStatus={isAdmin ? handleManageStatus : undefined}
          pagination={pagination}
          setPage={setPage}
        />
      )}

      <AccountOpenDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onSuccess={() => {
          void fetchAccounts(currentQuery);
        }}
      />

      <StatusChangeDialog
        open={isStatusOpen}
        onOpenChange={setIsStatusOpen}
        title="Gestionar Estado de Cuenta"
        description={
          statusAccount
            ? `Cuenta N° ${statusAccount.accountNumber} — Titular: ${statusAccount.client?.lastName ?? ''} ${statusAccount.client?.firstName ?? ''}`
            : ''
        }
        currentStatus={statusAccount?.status || 'ACTIVE'}
        options={buildAccountStatusOptions(statusAccount)}
        isLoading={isSubmitting}
        onConfirm={handleConfirmStatus}
      />
    </div>
  );
}
