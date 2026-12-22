import { BadRequestException } from '@nestjs/common';
import { AccountStatus, ClientStatus, Prisma } from '@prisma/client';
import { validateClientStatusTransition } from './client-status.rules';

describe('Client Domain Rules', () => {
  it('rejects deactivating a client who still has accounts with non-zero balance', () => {
    expect(() =>
      validateClientStatusTransition(
        ClientStatus.ACTIVE,
        ClientStatus.INACTIVE,
        [
          {
            status: AccountStatus.BLOCKED,
            balance: new Prisma.Decimal('25.00'),
          },
        ],
        'Retiro de la caja',
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects deactivating a client who still has ACTIVE accounts even at $0', () => {
    expect(() =>
      validateClientStatusTransition(
        ClientStatus.ACTIVE,
        ClientStatus.INACTIVE,
        [{ status: AccountStatus.ACTIVE, balance: new Prisma.Decimal('0.00') }],
        'Retiro de la caja',
      ),
    ).toThrow(BadRequestException);
  });

  it('allows deactivating a client when all accounts are CLOSED with $0 balance', () => {
    expect(() =>
      validateClientStatusTransition(
        ClientStatus.ACTIVE,
        ClientStatus.INACTIVE,
        [{ status: AccountStatus.CLOSED, balance: new Prisma.Decimal('0.00') }],
        'Socio liquidó todas sus cuentas',
      ),
    ).not.toThrow();
  });

  it('requires a reason for BLOCKED, SUSPENDED, and INACTIVE statuses', () => {
    expect(() =>
      validateClientStatusTransition(
        ClientStatus.ACTIVE,
        ClientStatus.BLOCKED,
        [],
        '   ',
      ),
    ).toThrow(BadRequestException);
  });

  it('allows reactivating a BLOCKED or SUSPENDED client', () => {
    expect(() =>
      validateClientStatusTransition(
        ClientStatus.SUSPENDED,
        ClientStatus.ACTIVE,
        [],
        'Asamblea levantó suspensión',
      ),
    ).not.toThrow();
  });
});
