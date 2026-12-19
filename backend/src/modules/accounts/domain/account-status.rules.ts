import { BadRequestException } from '@nestjs/common';
import { AccountStatus, Prisma } from '@prisma/client';
import { validateEcuadorianCedula } from '../../../common/validators/ecuadorian-id.validator';

export interface BeneficiaryInput {
  fullName: string;
  identificationNumber?: string | null;
  relationship: string;
  percentage: number | string | Prisma.Decimal;
}

const ZERO = new Prisma.Decimal(0);
const HUNDRED = new Prisma.Decimal(100);
const MIN_REASON_LENGTH = 5;

export function validateAccountStatusTransition(
  currentStatus: AccountStatus,
  nextStatus: AccountStatus,
  balance: Prisma.Decimal | number | string,
  reason?: string | null,
): void {
  if (currentStatus === AccountStatus.CLOSED) {
    throw new BadRequestException(
      'Una cuenta cerrada es definitiva y no puede reactivarse ni modificar su estado.',
    );
  }

  if (currentStatus === nextStatus) {
    throw new BadRequestException(
      `La cuenta ya se encuentra en estado ${currentStatus}.`,
    );
  }

  const trimmedReason = (reason ?? '').trim();
  if (
    nextStatus !== AccountStatus.ACTIVE &&
    trimmedReason.length < MIN_REASON_LENGTH
  ) {
    throw new BadRequestException(
      `Debe indicar un motivo válido (mínimo ${MIN_REASON_LENGTH} caracteres) para cambiar el estado a ${nextStatus}.`,
    );
  }

  if (nextStatus === AccountStatus.CLOSED) {
    const balanceDec = new Prisma.Decimal(balance);
    if (!balanceDec.equals(ZERO)) {
      throw new BadRequestException(
        `No se puede cerrar la cuenta porque mantiene un saldo de $${balanceDec.toFixed(2)}. Debe liquidarse a $0.00 en ventanilla primero.`,
      );
    }
  }
}

export function validateBeneficiaries(beneficiaries: BeneficiaryInput[]): void {
  if (beneficiaries.length === 0) {
    return;
  }

  let totalPct = ZERO;
  const seenIds = new Set<string>();

  for (const beneficiary of beneficiaries) {
    const pct = new Prisma.Decimal(beneficiary.percentage);
    if (pct.lte(ZERO) || pct.gt(HUNDRED)) {
      throw new BadRequestException(
        `El porcentaje de ${beneficiary.fullName} debe ser mayor a 0% y menor o igual a 100%.`,
      );
    }

    const idNum = (beneficiary.identificationNumber ?? '').trim();
    if (idNum) {
      if (seenIds.has(idNum)) {
        throw new BadRequestException(
          `El beneficiario con identificación ${idNum} está duplicado.`,
        );
      }
      seenIds.add(idNum);

      if (/^\d{10}$/.test(idNum)) {
        const cedulaCheck = validateEcuadorianCedula(idNum);
        if (!cedulaCheck.isValid) {
          throw new BadRequestException(
            `La cédula del beneficiario ${beneficiary.fullName} no es válida: ${cedulaCheck.error}.`,
          );
        }
      } else if (!/^[a-zA-Z0-9]{5,20}$/.test(idNum)) {
        throw new BadRequestException(
          `La identificación del beneficiario ${beneficiary.fullName} tiene un formato inválido.`,
        );
      }
    }

    totalPct = totalPct.plus(pct);
  }

  if (!totalPct.equals(HUNDRED)) {
    throw new BadRequestException(
      `El porcentaje total de los beneficiarios debe ser exactamente 100% (actual: ${totalPct.toFixed(2)}%).`,
    );
  }
}
