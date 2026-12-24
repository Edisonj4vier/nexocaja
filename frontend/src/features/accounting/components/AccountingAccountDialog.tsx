import { useEffect, useMemo, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { toast } from '@/stores/toast.store';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getApiErrorMessage } from '@/lib/utils';
import {
  createAccountingAccountSchema,
  type AccountingAccount,
  type AccountingAccountType,
  type CreateAccountingAccountFormValues,
  type UpdateAccountingAccountFormValues,
} from '../schemas/accounting.schema';
import { ACCOUNT_TYPE_OPTIONS } from '../utils/accountingMeta';

interface AccountingAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: AccountingAccount | null;
  parentOptions: AccountingAccount[];
  onCreate: (values: CreateAccountingAccountFormValues) => Promise<unknown>;
  onUpdate: (
    id: string,
    values: UpdateAccountingAccountFormValues,
  ) => Promise<unknown>;
}

export function AccountingAccountDialog({
  open,
  onOpenChange,
  account,
  parentOptions,
  onCreate,
  onUpdate,
}: AccountingAccountDialogProps) {
  const isEditing = Boolean(account);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const groupParents = useMemo(
    () => parentOptions.filter((a) => !a.isDetail && a.isActive),
    [parentOptions],
  );

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateAccountingAccountFormValues>({
    resolver: zodResolver(
      createAccountingAccountSchema,
    ) as Resolver<CreateAccountingAccountFormValues>,
    defaultValues: {
      code: '',
      name: '',
      type: 'ASSET',
      parentId: '',
      isDetail: true,
      allowManual: true,
    },
  });

  const selectedParentId = watch('parentId');
  const selectedType = watch('type');

  useEffect(() => {
    if (!open) return;
    if (account) {
      reset({
        code: account.code,
        name: account.name,
        type: account.type,
        parentId: account.parentId ?? '',
        isDetail: account.isDetail,
        allowManual: account.allowManual,
      });
      setIsActive(account.isActive);
    } else {
      reset({
        code: '',
        name: '',
        type: 'ASSET',
        parentId: '',
        isDetail: true,
        allowManual: true,
      });
      setIsActive(true);
    }
  }, [open, account, reset]);

  useEffect(() => {
    if (isEditing || !selectedParentId) return;
    const parent = groupParents.find((p) => p.id === selectedParentId);
    if (parent) {
      setValue('type', parent.type);
    }
  }, [isEditing, selectedParentId, groupParents, setValue]);

  const onSubmit = async (values: CreateAccountingAccountFormValues) => {
    setIsSubmitting(true);
    try {
      if (account) {
        await onUpdate(account.id, {
          name: values.name,
          isDetail: values.isDetail,
          allowManual: values.allowManual,
          isActive,
        });
        toast.success(`Cuenta ${account.code} actualizada correctamente.`);
      } else {
        await onCreate(values);
        toast.success(`Cuenta ${values.code} creada correctamente.`);
      }
      onOpenChange(false);
    } catch (err: unknown) {
      toast.error(
        getApiErrorMessage(err, 'No se pudo guardar la cuenta contable.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {isEditing
              ? `Editar Cuenta ${account?.code}`
              : 'Nueva Cuenta Contable'}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? 'Actualiza el nombre, comportamiento o estado de la cuenta contable.'
              : 'Registra una cuenta de grupo o de detalle en el Plan de Cuentas (CUC / SEPS).'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {!isEditing && (
            <div className="space-y-1.5">
              <Label htmlFor="acc-parent">Cuenta Padre (opcional)</Label>
              <select
                id="acc-parent"
                {...register('parentId')}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Ninguna (Cuenta raíz)</option>
                {groupParents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="acc-code">Código Contable</Label>
              <Input
                id="acc-code"
                placeholder="Ej. 110110"
                disabled={isEditing}
                {...register('code')}
              />
              {errors.code && (
                <p className="text-xs text-rose-600">{errors.code.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="acc-type">Tipo de Cuenta</Label>
              <select
                id="acc-type"
                disabled={isEditing || Boolean(selectedParentId)}
                value={selectedType}
                onChange={(e) =>
                  setValue('type', e.target.value as AccountingAccountType)
                }
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {ACCOUNT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="acc-name">Nombre de la Cuenta</Label>
            <Input
              id="acc-name"
              placeholder="Ej. Caja Chica Matriz"
              {...register('name')}
            />
            {errors.name && (
              <p className="text-xs text-rose-600">{errors.name.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-2.5 rounded-lg border border-slate-200 dark:border-zinc-800 p-3 bg-slate-50/50 dark:bg-zinc-900/50">
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                className="rounded border-slate-300"
                {...register('isDetail')}
              />
              <span>Cuenta de detalle (recibe movimientos contables)</span>
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                className="rounded border-slate-300"
                {...register('allowManual')}
              />
              <span>Permitir asientos manuales</span>
            </label>
            {isEditing && (
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded border-slate-300"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>Cuenta activa</span>
              </label>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              {isEditing ? 'Guardar Cambios' : 'Crear Cuenta'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
