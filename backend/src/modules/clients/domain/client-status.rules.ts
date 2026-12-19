import { BadRequestException } from '@nestjs/common';
import { AccountStatus, ClientStatus, Prisma } from '@prisma/client';

export interface ClientAccountSnapshot {
  status: AccountStatus;
  balance: Prisma.Decimal | number | string;
}

const ZERO = new Prisma.Decimal(0);
const MIN_REASON_LENGTH = 5;

export function validateClientStatusTransition(
  currentStatus: ClientStatus,
  nextStatus: ClientStatus,
  accounts: ClientAccountSnapshot[],
  reason?: string | null,
): void {
  if (currentStatus === nextStatus) {
    throw new BadRequestException(
      `El socio ya se encuentra en estado ${currentStatus}.`,
    );
  }

  const trimmedReason = (reason ?? '').trim();
  if (
    nextStatus !== ClientStatus.ACTIVE &&
    trimmedReason.length < MIN_REASON_LENGTH
  ) {
    throw new BadRequestException(
      `Debe indicar un motivo válido (mínimo ${MIN_REASON_LENGTH} caracteres) para cambiar el estado del socio.`,
    );
  }

  if (nextStatus === ClientStatus.INACTIVE) {
    const hasNonZeroBalance = accounts.some(
      (account) => !new Prisma.Decimal(account.balance).equals(ZERO),
    );
    if (hasNonZeroBalance) {
      throw new BadRequestException(
        'No se puede inactivar al socio mientras mantenga cuentas con saldo distinto de $0.00.',
      );
    }

    const hasOpenAccount = accounts.some(
      (account) => account.status !== AccountStatus.CLOSED,
    );
    if (hasOpenAccount) {
      throw new BadRequestException(
        'Debe cerrar todas las cuentas del socio antes de inactivar su expediente.',
      );
    }
  }
}
