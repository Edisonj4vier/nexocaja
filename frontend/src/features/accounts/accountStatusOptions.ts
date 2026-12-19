import type { StatusOption } from '@/components/shared/StatusChangeDialog';
import type { Account } from '@/types';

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
