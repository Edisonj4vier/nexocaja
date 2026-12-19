import { BadRequestException } from '@nestjs/common';
import { AccountStatus, Prisma } from '@prisma/client';
import {
  validateAccountStatusTransition,
  validateBeneficiaries,
} from './account-status.rules';

describe('Account Domain Rules', () => {
  describe('validateAccountStatusTransition', () => {
    it('forbids reactivating or modifying a CLOSED account', () => {
      expect(() =>
        validateAccountStatusTransition(
          AccountStatus.CLOSED,
          AccountStatus.ACTIVE,
          new Prisma.Decimal('0.00'),
          'Solicitud del socio',
        ),
      ).toThrow(BadRequestException);
    });

    it('forbids closing an account with non-zero balance', () => {
      expect(() =>
        validateAccountStatusTransition(
          AccountStatus.ACTIVE,
          AccountStatus.CLOSED,
          new Prisma.Decimal('15.50'),
          'Socio solicita cierre',
        ),
      ).toThrow(BadRequestException);
    });

    it('allows closing an account with zero balance and valid reason', () => {
      expect(() =>
        validateAccountStatusTransition(
          AccountStatus.ACTIVE,
          AccountStatus.CLOSED,
          new Prisma.Decimal('0.00'),
          'Socio liquida cuenta en ventanilla',
        ),
      ).not.toThrow();
    });

    it('requires a reason when blocking, freezing, inactivating, or closing', () => {
      expect(() =>
        validateAccountStatusTransition(
          AccountStatus.ACTIVE,
          AccountStatus.BLOCKED,
          new Prisma.Decimal('100.00'),
          '',
        ),
      ).toThrow(BadRequestException);
    });

    it('allows reactivating a BLOCKED or FROZEN account', () => {
      expect(() =>
        validateAccountStatusTransition(
          AccountStatus.BLOCKED,
          AccountStatus.ACTIVE,
          new Prisma.Decimal('100.00'),
          'Regularización completada',
        ),
      ).not.toThrow();
    });

    it('rejects no-op transition to the same status', () => {
      expect(() =>
        validateAccountStatusTransition(
          AccountStatus.ACTIVE,
          AccountStatus.ACTIVE,
          new Prisma.Decimal('10.00'),
          'Sin cambio',
        ),
      ).toThrow(BadRequestException);
    });
  });

  describe('validateBeneficiaries', () => {
    it('accepts decimal splits that sum to 100 exactly without float drift (30.1 + 30.2 + 39.7)', () => {
      expect(() =>
        validateBeneficiaries([
          { fullName: 'A', relationship: 'HIJO', percentage: 30.1 },
          { fullName: 'B', relationship: 'HIJO', percentage: 30.2 },
          { fullName: 'C', relationship: 'CONYUGE', percentage: 39.7 },
        ]),
      ).not.toThrow();
    });

    it('rejects negative percentages even when total equals 100 (150 + -50)', () => {
      expect(() =>
        validateBeneficiaries([
          { fullName: 'A', relationship: 'HIJO', percentage: 150 },
          { fullName: 'B', relationship: 'HIJO', percentage: -50 },
        ]),
      ).toThrow(BadRequestException);
    });

    it('rejects duplicate beneficiary identification numbers', () => {
      expect(() =>
        validateBeneficiaries([
          {
            fullName: 'A',
            identificationNumber: '1752466951',
            relationship: 'HIJO',
            percentage: 50,
          },
          {
            fullName: 'B',
            identificationNumber: '1752466951',
            relationship: 'HIJO',
            percentage: 50,
          },
        ]),
      ).toThrow(BadRequestException);
    });

    it('rejects invalid beneficiary Ecuadorian cedula when 10 digits are supplied', () => {
      expect(() =>
        validateBeneficiaries([
          {
            fullName: 'A',
            identificationNumber: '1752466952',
            relationship: 'HIJO',
            percentage: 100,
          },
        ]),
      ).toThrow(BadRequestException);
    });
  });
});
