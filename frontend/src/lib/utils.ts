import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import axios from "axios"
import type { User } from "@/types"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  return `$${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function getUserRoleName(user: Partial<User> | null | undefined): string {
  if (!user?.role) return '';
  return typeof user.role === 'string' ? user.role : user.role.name || '';
}

export function downloadFile(buffer: BlobPart, filename: string, contentType: string) {
  const blob = new Blob([buffer], { type: contentType });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export function getMovementTypeMeta(type: string): {
  label: string;
  isCredit: boolean;
  sign: '+' | '-';
} {
  switch (type) {
    case 'DEPOSIT':
      return { label: 'Depósito', isCredit: true, sign: '+' };
    case 'LOAN_DISBURSEMENT':
      return { label: 'Desembolso', isCredit: true, sign: '+' };
    case 'LOAN_PAYMENT':
      return { label: 'Pago Cuota', isCredit: false, sign: '-' };
    case 'WITHDRAWAL':
    default:
      return { label: 'Retiro', isCredit: false, sign: '-' };
  }
}

export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const message = (err.response?.data as { message?: string | string[] } | undefined)?.message;
    if (Array.isArray(message)) return message.join(', ');
    if (typeof message === 'string' && message.trim()) return message;
  }
  if (import.meta.env.DEV && err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return fallback;
}

export { printPdf } from './print-pdf';
