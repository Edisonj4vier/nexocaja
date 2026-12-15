import { useCallback, useEffect, useState } from 'react';
import { Search, UserCheck, X } from 'lucide-react';
import api from '@/lib/axios';
import { useDebounce } from '@/hooks/useDebounce';
import type { Client, ClientStatus } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  SearchTableModal,
  type SearchTableColumn,
} from '@/components/common/SearchTableModal';

export interface ClientSearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (client: Client) => void;
  selectedClientId?: string;
  statusFilter?: ClientStatus;
  title?: string;
}

const CLIENT_STATUS_LABELS: Record<ClientStatus, string> = {
  ACTIVE: 'ACTIVO',
  INACTIVE: 'INACTIVO',
  BLOCKED: 'BLOQUEADO',
  PENDING_VALIDATION: 'PENDIENTE',
};

const INITIAL_FILTERS = {
  memberCode: '',
  identificationFilter: '',
  name: '',
};

export function ClientSearchModal({
  open,
  onOpenChange,
  onSelect,
  selectedClientId,
  statusFilter,
  title = 'Lista de personas',
}: ClientSearchModalProps) {
  const [filters, setFilters] = useState<Record<string, string>>(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Client[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);

  const debouncedMemberCode = useDebounce(filters.memberCode, 300);
  const debouncedIdentification = useDebounce(filters.identificationFilter, 300);
  const debouncedName = useDebounce(filters.name, 300);

  const fetchClients = useCallback(
    async (targetPage: number, currentFilters: Record<string, string>) => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: '10',
        });
        if (statusFilter) params.set('status', statusFilter);
        if (currentFilters.memberCode?.trim()) {
          params.set('memberCode', currentFilters.memberCode.trim());
        }
        if (currentFilters.identificationFilter?.trim()) {
          params.set(
            'identificationFilter',
            currentFilters.identificationFilter.trim(),
          );
        }
        if (currentFilters.name?.trim()) {
          params.set('name', currentFilters.name.trim());
        }

        const { data } = await api.get<{
          data: Client[];
          meta: { total: number; page: number; totalPages: number };
        }>(`/clients?${params.toString()}`);

        setRows(data.data ?? []);
        setTotal(data.meta?.total ?? 0);
        setTotalPages(Math.max(1, data.meta?.totalPages ?? 1));
      } catch {
        setRows([]);
      } finally {
        setIsLoading(false);
      }
    },
    [statusFilter],
  );

  useEffect(() => {
    if (!open) return;
    fetchClients(page, {
      memberCode: debouncedMemberCode,
      identificationFilter: debouncedIdentification,
      name: debouncedName,
    });
  }, [
    open,
    page,
    debouncedMemberCode,
    debouncedIdentification,
    debouncedName,
    fetchClients,
  ]);

  const handleFilterChange = (key: string, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const columns: SearchTableColumn<Client>[] = [
    {
      key: 'memberCode',
      header: 'Código',
      widthClass: 'w-28',
      filterKey: 'memberCode',
      filterPlaceholder: 'Filtro',
      render: (c) => (
        <span className="font-mono text-slate-700 dark:text-zinc-300">
          {c.memberCode}
        </span>
      ),
    },
    {
      key: 'identificationNumber',
      header: 'Identificación',
      widthClass: 'w-36',
      filterKey: 'identificationFilter',
      filterPlaceholder: 'Filtro',
      render: (c) => (
        <span className="font-mono text-slate-800 dark:text-zinc-200">
          {c.identificationNumber}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Nombre',
      filterKey: 'name',
      filterPlaceholder: 'Filtro',
      render: (c) => (
        <span className="uppercase">
          {c.personType === 'LEGAL' && c.tradeName
            ? c.tradeName
            : `${c.lastName} ${c.firstName}`.trim()}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      widthClass: 'w-24',
      align: 'center',
      render: (c) => (
        <Badge variant="outline" className="text-[10px] font-medium">
          {CLIENT_STATUS_LABELS[c.status] ?? c.status}
        </Badge>
      ),
    },
  ];

  return (
    <SearchTableModal<Client>
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      subtitle="Personas"
      columns={columns}
      rows={rows}
      getRowKey={(c) => c.id}
      selectedKey={selectedClientId}
      total={total}
      page={page}
      totalPages={totalPages}
      isLoading={isLoading}
      emptyMessage="No se encontraron socios con los filtros ingresados."
      filters={filters}
      onFilterChange={handleFilterChange}
      onPageChange={setPage}
      onSearch={() => fetchClients(page, filters)}
      onSelect={onSelect}
    />
  );
}

export interface ClientSelectorFieldProps {
  selectedClient: Client | null;
  onSelect: (client: Client) => void;
  onClear?: () => void;
  placeholder?: string;
  statusFilter?: ClientStatus;
  modalTitle?: string;
  disabled?: boolean;
}

export function ClientSelectorField({
  selectedClient,
  onSelect,
  onClear,
  placeholder = 'Buscar y seleccionar socio...',
  statusFilter,
  modalTitle,
  disabled = false,
}: ClientSelectorFieldProps) {
  const [open, setOpen] = useState(false);

  const clientDisplayName = selectedClient
    ? selectedClient.personType === 'LEGAL' && selectedClient.tradeName
      ? selectedClient.tradeName
      : `${selectedClient.lastName} ${selectedClient.firstName}`.trim()
    : '';

  return (
    <>
      {!selectedClient ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen(true)}
          className="w-full h-9 px-3 rounded-lg border border-input bg-background hover:bg-slate-50 dark:hover:bg-zinc-900 flex items-center justify-between text-sm text-slate-500 transition-colors disabled:opacity-50 cursor-pointer"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="truncate">{placeholder}</span>
          </span>
          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0 ml-2">
            Buscar
          </span>
        </button>
      ) : (
        <div className="px-3 py-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100 flex items-center gap-1.5 truncate">
              <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">{clientDisplayName}</span>
            </p>
            <p className="text-[11px] font-mono text-slate-500">
              {selectedClient.memberCode} • CI: {selectedClient.identificationNumber}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-[11px] px-2"
              onClick={() => setOpen(true)}
              disabled={disabled}
            >
              Cambiar
            </Button>
            {onClear && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-slate-500 hover:text-rose-600"
                onClick={onClear}
                disabled={disabled}
                title="Quitar socio"
              >
                <X className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        </div>
      )}

      <ClientSearchModal
        open={open}
        onOpenChange={setOpen}
        onSelect={onSelect}
        selectedClientId={selectedClient?.id}
        statusFilter={statusFilter}
        title={modalTitle}
      />
    </>
  );
}
