import { useEffect, useState } from 'react';
import { useUsers } from './hooks/useUsers';
import type { User } from './hooks/useUsers';
import { UsersTable } from './components/UsersTable';
import { UserFormDialog } from './components/UserFormDialog';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { TableToolbar } from '@/components/shared/TableToolbar';
import { useDebounce } from '@/hooks/useDebounce';
import { downloadFile } from '@/lib/utils';
import { printPdf } from '@/lib/print-pdf';

export default function UsersPage() {
  const currentUser = useAuthStore((state) => state.user);
  
  const {
    users,
    pagination,
    roles,
    isLoading,
    error,
    fetchUsers,
    fetchRoles,
    createUser,
    updateUser,
    toggleStatus,
    clearError,
    exportUsers,
  } = useUsers();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  
  const debouncedSearch = useDebounce(search, 500);

  useEffect(() => {
    fetchRoles();
    fetchUsers({ page, search: debouncedSearch, startDate, endDate });
  }, [fetchRoles, fetchUsers, page, debouncedSearch, startDate, endDate]);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, startDate, endDate]);

  const handleCreate = () => {
    clearError();
    setSelectedUser(null);
    setIsDialogOpen(true);
  };

  const handleEdit = (user: User) => {
    clearError();
    setSelectedUser(user);
    setIsDialogOpen(true);
  };

  const handleToggleStatus = async (user: User) => {
    if (
      confirm(
        `¿Estás seguro de que deseas ${
          user.status === 'ACTIVE' ? 'desactivar' : 'activar'
        } al usuario ${user.firstName} ${user.lastName}?`
      )
    ) {
      await toggleStatus(user.id);
    }
  };

  const handleFormSubmit = async (data: Record<string, unknown>) => {
    if (selectedUser) {
      await updateUser(selectedUser.id, data);
    } else {
      await createUser(data);
    }
  };

  const handleExport = async (format: 'excel' | 'pdf') => {
    const blob = await exportUsers(format, { search: debouncedSearch, startDate, endDate });
    if (blob) {
      if (format === 'excel') {
        const filename = 'usuarios_siete_colinas.xlsx';
        const contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        downloadFile(blob, filename, contentType);
      } else {
        await printPdf(blob, 'usuarios_siete_colinas.pdf');
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Gestión de Usuarios
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Administra los usuarios y cajeros del sistema.
          </p>
        </div>
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" /> Nuevo Usuario
        </Button>
      </div>

      <TableToolbar
        search={search}
        onSearchChange={setSearch}
        startDate={startDate}
        onStartDateChange={setStartDate}
        endDate={endDate}
        onEndDateChange={setEndDate}
        placeholder="Buscar por nombre o correo..."
        onExportExcel={() => handleExport('excel')}
        onExportPdf={() => handleExport('pdf')}
        isExporting={isLoading}
      />

      {error && (
        <div className="bg-red-50 text-red-500 p-4 rounded-md border border-red-200">
          {error}
        </div>
      )}

      {isLoading && !users.length ? (
        <div className="text-center text-zinc-500 py-10">
          Cargando usuarios...
        </div>
      ) : (
        <UsersTable
          data={users}
          currentUserId={currentUser?.id}
          onEdit={handleEdit}
          onToggleStatus={handleToggleStatus}
          pagination={pagination}
          setPage={setPage}
        />
      )}

      <UserFormDialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) clearError();
        }}
        user={selectedUser}
        roles={roles}
        currentUserId={currentUser?.id}
        onSubmit={handleFormSubmit}
        isLoading={isLoading}
      />
    </div>
  );
}
