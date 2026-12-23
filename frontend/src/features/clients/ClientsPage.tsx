import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useClients } from './hooks/useClients';
import type { Client } from '@/types';
import { ClientsTable } from './components/ClientsTable';
import { ClientWizardDialog } from './components/ClientWizardDialog';
import { Button } from '@/components/ui/button';
import { UserPlus } from 'lucide-react';
import { TableToolbar } from '@/components/shared/TableToolbar';
import { useDebounce } from '@/hooks/useDebounce';
import { downloadFile, getUserRoleName } from '@/lib/utils';
import { printPdf } from '@/lib/print-pdf';
import { toast } from '@/stores/toast.store';
import { useAuthStore } from '@/stores/auth.store';

export default function ClientsPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const isAdmin = getUserRoleName(user) === 'ADMIN';

  const {
    clients,
    pagination,
    isLoading,
    isSubmitting,
    error,
    fetchClients,
    createClient,
    updateClient,
    exportClients,
  } = useClients();

  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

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

  useEffect(() => {
    fetchClients({
      page,
      search: debouncedSearch || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    });
  }, [fetchClients, page, debouncedSearch, startDate, endDate]);

  const handleCreate = () => {
    setSelectedClient(null);
    setIsWizardOpen(true);
  };

  const handleEdit = (client: Client) => {
    setSelectedClient(client);
    setIsWizardOpen(true);
  };

  const handleView = (client: Client) => {
    navigate(`/app/clients/${client.id}`);
  };

  const handleWizardSubmit = async (data: Record<string, unknown>): Promise<boolean> => {
    if (selectedClient) {
      const { data: updated, error: errMsg } = await updateClient(selectedClient.id, data);
      if (!updated) {
        toast.error('No se pudo actualizar el socio', errMsg || 'Verifica los datos ingresados.');
        return false;
      }
      toast.success(
        '¡Ficha de Socio Actualizada!',
        `Los datos de ${updated.lastName} ${updated.firstName} se actualizaron correctamente.`,
      );
    } else {
      const { data: created, error: errMsg } = await createClient(data);
      if (!created) {
        toast.error('No se pudo registrar el socio', errMsg || 'Verifica los datos ingresados.');
        return false;
      }
      toast.success(
        '¡Socio Registrado Exitosamente!',
        `Se generó el expediente oficial ${created.memberCode || ''} para ${created.lastName} ${created.firstName}.`,
        {
          action: {
            label: 'Ver Ficha 360°',
            onClick: () => navigate(`/app/clients/${created.id}`),
          },
        },
      );
    }

    setIsWizardOpen(false);
    await fetchClients({
      page,
      search: debouncedSearch || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    });
    return true;
  };

  const handleExport = async (format: 'excel' | 'pdf') => {
    const blob = await exportClients(format, {
      search: debouncedSearch || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    });
    if (!blob) {
      toast.error('Error al exportar socios', 'No se pudo generar el documento solicitado.');
      return;
    }
    if (format === 'excel') {
      downloadFile(
        blob,
        'socios_siete_colinas.xlsx',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
    } else {
      await printPdf(blob, 'socios_siete_colinas.pdf');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Directorio de Socios
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            Registro, expedientes integrales y estados de los socios de la caja comunitaria.
          </p>
        </div>
        <Button
          onClick={handleCreate}
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs h-9 px-4 gap-1.5 shadow-xs"
        >
          <UserPlus className="w-4 h-4" />
          Registrar Socio
        </Button>
      </div>

      <TableToolbar
        search={search}
        onSearchChange={handleSearchChange}
        startDate={startDate}
        onStartDateChange={handleStartDateChange}
        endDate={endDate}
        onEndDateChange={handleEndDateChange}
        placeholder="Buscar por cédula, código (SOC-), apellidos o nombres..."
        onExportExcel={isAdmin ? () => handleExport('excel') : undefined}
        onExportPdf={isAdmin ? () => handleExport('pdf') : undefined}
        isExporting={isLoading}
      />

      {error && (
        <div className="bg-rose-50 text-rose-600 p-4 rounded-xl border border-rose-200 text-xs">
          {error}
        </div>
      )}

      {isLoading && !clients.length ? (
        <div className="text-center text-slate-400 py-12 text-xs">
          Cargando socios...
        </div>
      ) : (
        <ClientsTable
          data={clients}
          onEdit={handleEdit}
          onView={handleView}
          pagination={pagination}
          setPage={setPage}
        />
      )}

      <ClientWizardDialog
        open={isWizardOpen}
        onOpenChange={setIsWizardOpen}
        client={selectedClient}
        onSubmit={handleWizardSubmit}
        isLoading={isSubmitting}
      />
    </div>
  );
}
