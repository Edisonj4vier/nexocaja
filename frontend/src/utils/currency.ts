/**
 * Utilidades puras de parseo y formateo monetario en USD (formato bancario Ecuador/SEPS: 1,000.00).
 * Coma (,) para miles y punto (.) para decimales, consistente con formatCurrency() en toda la app.
 */

function normalizeRawCurrencyString(raw: string): string {
  const cleaned = raw.replace(/[^0-9.,]/g, '');
  if (!cleaned) return '';

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  // Caso 1: Formato europeo/latino pegado (ej. "1.000,50" o "25.400,00") -> última coma es decimal
  if (hasComma && hasDot) {
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    if (lastComma > lastDot) {
      return cleaned.replace(/\./g, '').replace(',', '.');
    }
    // Formato USD/EC (ej. "1,000.50") -> quitar comas de miles
    return cleaned.replace(/,/g, '');
  }

  // Caso 2: Solo comas
  if (hasComma && !hasDot) {
    const parts = cleaned.split(',');
    // Si hay una sola coma y 1 o 2 dígitos tras ella (ej. "850,50" o "850,"), tratarla como decimal
    if (parts.length === 2 && parts[1].length <= 2) {
      return `${parts[0]}.${parts[1]}`;
    }
    // Caso contrario son separadores de miles (ej. "1,000" o "1,000,000")
    return cleaned.replace(/,/g, '');
  }

  // Caso 3: Solo puntos
  if (hasDot && !hasComma) {
    const parts = cleaned.split('.');
    // Múltiples puntos (ej. "1.000.000") -> separadores de miles
    if (parts.length > 2) {
      return cleaned.replace(/\./g, '');
    }
    return cleaned;
  }

  return cleaned;
}

function addThousandsCommas(integerPart: string): string {
  if (integerPart.length <= 3) return integerPart;
  const chunks: string[] = [];
  for (let i = integerPart.length; i > 0; i -= 3) {
    chunks.push(integerPart.slice(Math.max(0, i - 3), i));
  }
  return chunks.reverse().join(',');
}

/**
 * Convierte una entrada de texto monetario en un número limpio (o '' si está vacío).
 */
export function parseCurrencyInput(raw: string): number | '' {
  const normalized = normalizeRawCurrencyString(raw);
  if (!normalized || normalized === '.') return '';

  const [rawInt, rawDec] = normalized.split('.');
  const limited =
    rawDec !== undefined ? `${rawInt || '0'}.${rawDec.slice(0, 2)}` : rawInt;
  const num = Number(limited);
  if (!Number.isFinite(num) || num < 0) return '';
  return Math.round(num * 100) / 100;
}

/**
 * Formatea el texto monetario en tiempo real mientras el usuario escribe (ej. "1000.5" -> "1,000.5").
 */
export function formatCurrencyInput(raw: string): string {
  const normalized = normalizeRawCurrencyString(raw);
  if (!normalized) return '';

  const hasDecimal = normalized.includes('.');
  const [rawInt = '', rawDec = ''] = normalized.split('.');

  let intPart = rawInt.replace(/^0+(?=\d)/, '');
  if (!intPart && hasDecimal) {
    intPart = '0';
  }
  const formattedInt = intPart ? addThousandsCommas(intPart) : '';

  if (hasDecimal) {
    return `${formattedInt}.${rawDec.slice(0, 2)}`;
  }

  return formattedInt;
}

/**
 * Formatea un valor numérico o cadena al perder el foco a exactamente 2 decimales (ej. 1000 -> "1,000.00").
 */
export function formatCurrencyOnBlur(
  value: number | string | null | undefined,
): string {
  if (value === '' || value === null || value === undefined) return '';
  const num = typeof value === 'number' ? value : parseCurrencyInput(String(value));
  if (num === '' || !Number.isFinite(num)) return '';
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
