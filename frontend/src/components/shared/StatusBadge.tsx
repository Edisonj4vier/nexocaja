import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type StatusType =
  | 'ACTIVE'
  | 'INACTIVE'
  | 'BLOCKED'
  | 'SUSPENDED'
  | 'FROZEN'
  | 'LOCKED'
  | 'OPEN'
  | 'CLOSED';

const statusConfig: Record<
  StatusType,
  { label: string; variant: 'default' | 'destructive' | 'secondary' | 'outline'; className?: string }
> = {
  ACTIVE: {
    label: 'Activo',
    variant: 'default',
    className: 'bg-emerald-600 hover:bg-emerald-700 text-white',
  },
  INACTIVE: {
    label: 'Inactivo',
    variant: 'secondary',
    className: 'bg-slate-200 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300',
  },
  BLOCKED: {
    label: 'Bloqueado',
    variant: 'destructive',
  },
  SUSPENDED: {
    label: 'Suspendido',
    variant: 'outline',
    className: 'border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  },
  FROZEN: {
    label: 'Congelada',
    variant: 'outline',
    className: 'border-sky-400 bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300',
  },
  LOCKED: {
    label: 'Bloqueado',
    variant: 'destructive',
  },
  OPEN: {
    label: 'Abierta',
    variant: 'default',
    className: 'bg-emerald-600 hover:bg-emerald-700 text-white',
  },
  CLOSED: {
    label: 'Cerrada',
    variant: 'secondary',
    className: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  },
};

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = statusConfig[status as StatusType] || {
    label: status,
    variant: 'outline' as const,
  };

  return (
    <Badge variant={config.variant} className={cn(config.className)}>
      {config.label}
    </Badge>
  );
}
