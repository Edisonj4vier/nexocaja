import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AlertCircle } from 'lucide-react';

export interface StatusOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
  disabledReason?: string;
}

interface StatusChangeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  currentStatus: string;
  options: StatusOption[];
  isLoading: boolean;
  onConfirm: (nextStatus: string, reason: string) => Promise<boolean>;
}

export function StatusChangeDialog({
  open,
  onOpenChange,
  title,
  description,
  currentStatus,
  options,
  isLoading,
  onConfirm,
}: StatusChangeDialogProps) {
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const firstAvailable = options.find(
        (opt) => opt.value !== currentStatus && !opt.disabled,
      );
      setSelectedStatus(firstAvailable?.value || '');
      setReason('');
      setLocalError(null);
    }
  }, [open, currentStatus, options]);

  const requiresReason = selectedStatus !== '' && selectedStatus !== 'ACTIVE';

  const handleSubmit = async () => {
    if (!selectedStatus || selectedStatus === currentStatus) {
      setLocalError('Seleccione un estado destino distinto al actual.');
      return;
    }
    if (requiresReason && reason.trim().length < 5) {
      setLocalError('Ingrese un motivo claro de al menos 5 caracteres para auditoría.');
      return;
    }

    setLocalError(null);
    const ok = await onConfirm(selectedStatus, reason.trim());
    if (ok) {
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isLoading && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">{title}</DialogTitle>
          <DialogDescription className="text-xs">{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Nuevo Estado *</Label>
            <Select value={selectedStatus} onValueChange={setSelectedStatus}>
              <SelectTrigger className="h-9 w-full text-xs">
                <SelectValue placeholder="Seleccione estado destino" />
              </SelectTrigger>
              <SelectContent>
                {options
                  .filter((opt) => opt.value !== currentStatus)
                  .map((opt) => (
                    <SelectItem
                      key={opt.value}
                      value={opt.value}
                      disabled={opt.disabled}
                    >
                      {opt.label}
                      {opt.disabled && opt.disabledReason ? ` (${opt.disabledReason})` : ''}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">
              Motivo / Observación de Auditoría {requiresReason ? '*' : '(Opcional)'}
            </Label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              maxLength={300}
              placeholder="Ej. Solicitud formal del socio / Medida preventiva de auditoría"
              className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          {localError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{localError}</span>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isLoading}
            onClick={() => onOpenChange(false)}
            className="text-xs"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isLoading || !selectedStatus}
            onClick={handleSubmit}
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            {isLoading ? 'Aplicando...' : 'Confirmar Cambio'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
