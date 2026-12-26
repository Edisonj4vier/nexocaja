import { useMemo, useState } from 'react';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import {
  GitBranch,
  Pencil,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { useDebounce } from '@/hooks/useDebounce';
import {
  type AccountingAccount,
  type AccountingAccountType,
} from './schemas/accounting.schema';
import {
  ACCOUNT_TYPE_META,
  ACCOUNT_TYPE_OPTIONS,
} from './utils/accountingMeta';
import { useAccountingAccounts } from './hooks/useAccountingAccounts';
import { AccountingAccountDialog } from './components/AccountingAccountDialog';

const columnHelper = createColumnHelper<AccountingAccount>();

export default function ChartOfAccountsPage() {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<AccountingAccountType | ''>('');
  const [detailFilter, setDetailFilter] = useState<'all' | 'true' | 'false'>('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AccountingAccount | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  const {
    accounts,
    isLoading,
    error,
    refetch,
    createAccount,
    updateAccount,
  } = useAccountingAccounts({
    search: debouncedSearch,
    type: typeFilter,
    isDetail: detailFilter,
  });

  const handleOpenCreate = () => {
    setEditingAccount(null);
    setDialogOpen(true);
  };

  const handleOpenEdit = (account: AccountingAccount) => {
    setEditingAccount(account);
    setDialogOpen(true);
  };

  const stats = useMemo(() => {
    const total = accounts.length;
    const detailCount = accounts.filter((a) => a.isDetail).length;
    const activeCount = accounts.filter((a) => a.isActive).length;
    return { total, detailCount, groupCount: total - detailCount, activeCount };
  }, [accounts]);

  const columns = useMemo(
    () => [
      columnHelper.accessor('code', {
        header: 'Código',
        cell: (info) => {
          const row = info.row.original;
          const indentPx = Math.max(0, (row.level - 1) * 16);
          return (
            <div
              className="flex items-center gap-2 font-mono text-xs sm:text-sm"
              style={{ paddingLeft: `${indentPx}px` }}
            >
              <span
                className={
                  row.isDetail
                    ? 'font-medium text-slate-700 dark:text-zinc-300'
                    : 'font-bold text-slate-900 dark:text-zinc-100'
                }
              >
                {row.code}
              </span>
            </div>
          );
        },
      }),
      columnHelper.accessor('name', {
        header: 'Nombre de Cuenta',
        cell: (info) => {
          const row = info.row.original;
          return (
            <div className="flex flex-col">
              <span
                className={
                  row.isDetail
                    ? 'text-sm text-slate-700 dark:text-zinc-200'
                    : 'text-sm font-semibold text-slate-900 dark:text-zinc-100'
                }
              >
                {row.name}
              </span>
              {row.parent && (
                <span className="text-[11px] text-slate-400">
                  Padre: {row.parent.code} — {row.parent.name}
                </span>
              )}
            </div>
          );
        },
      }),
      columnHelper.accessor('type', {
        header: 'Tipo',
        cell: (info) => {
          const meta = ACCOUNT_TYPE_META[info.getValue()];
          return (
            <Badge variant="outline" className={meta.badgeClass}>
              {meta.label}
            </Badge>
          );
        },
      }),
      columnHelper.accessor('isDetail', {
        header: 'Nivel / Clase',
        cell: (info) => {
          const row = info.row.original;
          return (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-mono">
                N{row.level}
              </span>
              <Badge
                variant="outline"
                className={
                  row.isDetail
                    ? 'text-[11px] border-slate-200 text-slate-700 dark:border-zinc-700 dark:text-zinc-300'
                    : 'text-[11px] border-emerald-200 bg-emerald-50/50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                }
              >
                {row.isDetail ? 'Detalle' : 'Grupo'}
              </Badge>
            </div>
          );
        },
      }),
      columnHelper.accessor('isActive', {
        header: 'Estado',
        cell: (info) => {
          const active = info.getValue();
          return (
            <Badge
              variant="outline"
              className={
                active
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-slate-200 bg-slate-100 text-slate-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400'
              }
            >
              {active ? 'Activa' : 'Inactiva'}
            </Badge>
          );
        },
      }),
      columnHelper.display({
        id: 'actions',
        header: () => <span className="sr-only">Acciones</span>,
        cell: (info) => (
          <div className="flex justify-end">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleOpenEdit(info.row.original)}
              className="gap-1.5 text-slate-600 hover:text-emerald-700"
            >
              <Pencil className="w-3.5 h-3.5" />
              Editar
            </Button>
          </div>
        ),
      }),
    ],
    [],
  );

  const table = useReactTable({
    data: accounts,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 flex items-center justify-center">
              <GitBranch className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
                Plan de Cuentas (CUC / SEPS)
              </h1>
              <p className="text-sm text-slate-500 dark:text-zinc-400">
                Catálogo contable jerárquico de Siete Colinas · Caja Comunal.
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => void refetch()}
            disabled={isLoading}
            title="Actualizar"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
          <Button onClick={handleOpenCreate} className="gap-2">
            <Plus className="w-4 h-4" />
            Nueva Cuenta
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Total Cuentas
            </p>
            <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100 mt-1">
              {stats.total}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Cuentas de Grupo
            </p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {stats.groupCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Cuentas de Detalle
            </p>
            <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
              {stats.detailCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Activas
            </p>
            <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100 mt-1">
              {stats.activeCount}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Toolbar */}
      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por código o nombre (ej. 210135, 3103, Ahorro, Aportación)..."
              className="pl-9"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as AccountingAccountType | '')
            }
            aria-label="Filtrar por tipo de cuenta"
            className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Todos los tipos</option>
            {ACCOUNT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <select
            value={detailFilter}
            onChange={(e) =>
              setDetailFilter(e.target.value as 'all' | 'true' | 'false')
            }
            aria-label="Filtrar por clase de cuenta"
            className="flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="all">Grupo y Detalle</option>
            <option value="false">Solo Grupo</option>
            <option value="true">Solo Detalle</option>
          </select>
        </CardContent>
      </Card>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 dark:bg-zinc-900/80 border-b border-slate-200 dark:border-zinc-800">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400"
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    Cargando plan de cuentas...
                  </td>
                </tr>
              ) : table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    No se encontraron cuentas contables con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className={
                      row.original.isDetail
                        ? 'hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors'
                        : 'bg-slate-50/40 dark:bg-zinc-900/40 hover:bg-slate-50 dark:hover:bg-zinc-800/50 transition-colors'
                    }
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-2.5">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <AccountingAccountDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        account={editingAccount}
        parentOptions={accounts}
        onCreate={createAccount}
        onUpdate={updateAccount}
      />
    </div>
  );
}
