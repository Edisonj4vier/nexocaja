import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMovements } from './hooks/useMovements';
import type { Movement } from '@/types';
import type { ColumnDef } from '@tanstack/react-table';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Receipt,
} from 'lucide-react';
import { TransactionFormDialog } from './components/TransactionFormDialog';
import { TransactionVoucherModal } from './components/TransactionVoucherModal';
import { TableToolbar } from '@/components/shared/TableToolbar';
import { useDebounce } from '@/hooks/useDebounce';
import { downloadFile } from '@/lib/utils';
import { printPdf } from '@/lib/print-pdf';
import type { TransactionVoucher } from '@/types';
import api from '@/lib/axios';

export default function MovementsPage() {
  const [searchParams] = useSearchParams();
  const accountParam = searchParams.get('account') || '';
  const actionParam = searchParams.get('action') || '';

  const {
    movements,
    pagination,
    isLoading,
    error,
    fetchMovements,
    deposit,
    withdrawal,
    exportMovements,
  } = useMovements();

  const [isDepositOpen, setIsDepositOpen] = useState(
    actionParam === 'deposit' || Boolean(accountParam && actionParam !== 'withdrawal')
  );
  const [isWithdrawalOpen, setIsWithdrawalOpen] = useState(actionParam === 'withdrawal');
  const [filterType, setFilterType] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(accountParam);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [selectedVoucher, setSelectedVoucher] = useState<TransactionVoucher | null>(null);
  const [isVoucherOpen, setIsVoucherOpen] = useState(false);

  const handleOpenVoucher = async (movementId: string) => {
    try {
      const response = await api.get(`/movements/${movementId}/voucher`);
      setSelectedVoucher(response.data);
      setIsVoucherOpen(true);
    } catch (err) {
      console.error('Error al cargar voucher', err);
    }
  };

  
  const debouncedSearch = useDebounce(search, 500);

  useEffect(() => {
    const params: Record<string, unknown> = { page, search: debouncedSearch, startDate, endDate };
    if (filterType !== 'ALL') params.type = filterType;
    fetchMovements(params);
  }, [fetchMovements, page, filterType, debouncedSearch, startDate, endDate]);

  const handleFilterChange = useCallback((type: string) => {
    setFilterType(type);
    setPage(1); // Reset to page 1 when filter changes
  }, []);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, startDate, endDate]);

  const handleExport = async (format: 'excel' | 'pdf') => {
    const params: Record<string, unknown> = { search: debouncedSearch, startDate, endDate };
    if (filterType !== 'ALL') params.type = filterType;

    const blob = await exportMovements(format, params);
    if (blob) {
      if (format === 'excel') {
        const filename = 'movimientos_siete_colinas.xlsx';
        const contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        downloadFile(blob, filename, contentType);
      } else {
        await printPdf(blob, 'movimientos_siete_colinas.pdf');
      }
    }
  };

  const columns: ColumnDef<Movement>[] = [
    {
      id: 'index',
      header: '#',
      cell: ({ row }) => (
        <span className="text-zinc-500 font-mono text-sm">
          {((pagination?.page || 1) - 1) * 10 + row.index + 1}
        </span>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: 'Fecha y Hora',
      cell: ({ row }) => {
        const date = new Date(row.original.createdAt);
        const formatted = date.toLocaleString('es-EC', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        return <span className="text-sm font-medium">{formatted}</span>;
      },
    },
    {
      accessorKey: 'type',
      header: 'Descripción',
      cell: ({ row }) => {
        const type = row.original.type;
        const isCredit = type === 'DEPOSIT' || type === 'LOAN_DISBURSEMENT';
        const observations =
          row.original.observations ||
          (type === 'LOAN_DISBURSEMENT'
            ? 'Desembolso de préstamo'
            : type === 'LOAN_PAYMENT'
              ? 'Débito por pago de cuota'
              : type === 'DEPOSIT'
                ? 'Depósito en ventanilla'
                : 'Retiro en ventanilla');
        return (
          <div className="flex items-center gap-3">
            {isCredit ? (
              <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center flex-shrink-0">
                <ArrowDownToLine className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
            ) : (
              <div className="w-8 h-8 rounded-full bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center flex-shrink-0">
                <ArrowUpFromLine className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              </div>
            )}
            <div>
              <p className="font-medium text-sm text-zinc-900 dark:text-zinc-100">
                {observations}
              </p>
              <p className="text-xs text-zinc-500">
                Cta: {row.original.account?.accountNumber || '-'}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: 'account.client',
      header: 'Cliente / Cajero',
      cell: ({ row }) => {
        const client = row.original.account?.client;
        const user = row.original.user;
        return (
          <div>
            <p className="text-sm font-medium">{client ? `${client.lastName} ${client.firstName}` : '-'}</p>
            <p className="text-xs text-zinc-500">Cajero: {user ? `${user.lastName} ${user.firstName}` : '-'}</p>
          </div>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Estado',
      cell: () => (
        <Badge className="bg-zinc-100 text-zinc-800 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 font-normal">
          Completado
        </Badge>
      ),
    },
    {
      accessorKey: 'amount',
      header: () => <div className="text-right">Monto</div>,
      cell: ({ row }) => {
        const type = row.original.type;
        const isCredit = type === 'DEPOSIT' || type === 'LOAN_DISBURSEMENT';
        const color = isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400';
        const sign = isCredit ? '+' : '-';
        const amount = Number(row.original.amount).toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
        
        return (
          <div className={`text-right font-mono font-medium ${color}`}>
            {sign}${amount}
          </div>
        );
      },
    },
    {
      id: 'voucher',
      header: () => <div className="text-center">Comprobante</div>,
      cell: ({ row }) => (
        <div className="text-center">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleOpenVoucher(row.original.id)}
            className="h-8 px-2.5 text-xs text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-semibold gap-1.5"
            title="Ver Boucher / Comprobante Oficial"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Boucher</span>
          </Button>
        </div>
      ),
    },
  ];

  const table = useReactTable({
    data: movements,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Movimientos
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Registra depósitos y retiros, y consulta el historial de movimientos.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => setIsDepositOpen(true)}
            className="bg-green-600 hover:bg-green-700 text-white"
          >
            <ArrowDownToLine className="mr-2 h-4 w-4" /> Depósito
          </Button>
          <Button
            variant="destructive"
            onClick={() => setIsWithdrawalOpen(true)}
          >
            <ArrowUpFromLine className="mr-2 h-4 w-4" /> Retiro
          </Button>
        </div>
      </div>

      {/* Filter and Toolbar */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <Label className="text-sm text-zinc-500">Filtrar por:</Label>
          <Select value={filterType} onValueChange={handleFilterChange}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todos</SelectItem>
              <SelectItem value="DEPOSIT">Depósitos</SelectItem>
              <SelectItem value="WITHDRAWAL">Retiros</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <TableToolbar
          search={search}
          onSearchChange={setSearch}
          startDate={startDate}
          onStartDateChange={setStartDate}
          endDate={endDate}
          onEndDateChange={setEndDate}
          placeholder="Buscar por usuario, cajero o N° de cuenta..."
          onExportExcel={() => handleExport('excel')}
          onExportPdf={() => handleExport('pdf')}
          isExporting={isLoading}
          onReset={() => setFilterType('ALL')}
        />
      </div>

      {error && (
        <div className="bg-red-50 text-red-500 p-4 rounded-md border border-red-200">
          {error}
        </div>
      )}

      {/* Movements Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Historial de Movimientos</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead key={header.id}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows?.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow key={row.id}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={columns.length} className="h-24 text-center">
                      No hay movimientos registrados.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <div className="flex items-center justify-between mt-4 px-2">
            <div className="flex-1 text-sm text-zinc-500">
              Página {pagination?.page || 1} de {pagination?.lastPage || 1} ({pagination?.total || 0} movimientos)
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={!pagination || pagination.page <= 1}
              >
                Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.min(pagination.lastPage, p + 1))}
                disabled={!pagination || pagination.page >= pagination.lastPage}
              >
                Siguiente
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Deposit Dialog */}
      <TransactionFormDialog
        open={isDepositOpen}
        onOpenChange={setIsDepositOpen}
        type="deposit"
        onSubmit={deposit}
        isLoading={isLoading}
        initialAccountNumber={accountParam}
      />

      {/* Withdrawal Dialog */}
      <TransactionFormDialog
        open={isWithdrawalOpen}
        onOpenChange={setIsWithdrawalOpen}
        type="withdrawal"
        onSubmit={withdrawal}
        isLoading={isLoading}
        initialAccountNumber={accountParam}
      />

      {/* Standalone Re-print / View Voucher Modal */}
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
