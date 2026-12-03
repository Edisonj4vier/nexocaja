import { describe, it, expect } from 'vitest';
import {
  formatCurrencyInput,
  formatCurrencyOnBlur,
  parseCurrencyInput,
} from '../currency';

describe('currency input utilities (USD / Ecuador banking format: 1,000.00)', () => {
  describe('parseCurrencyInput', () => {
    it('parses plain integers and decimals', () => {
      expect(parseCurrencyInput('1000')).toBe(1000);
      expect(parseCurrencyInput('850.5')).toBe(850.5);
      expect(parseCurrencyInput('12345.67')).toBe(12345.67);
    });

    it('parses US/Ecuador formatted strings with comma thousands and dot decimal', () => {
      expect(parseCurrencyInput('1,000.00')).toBe(1000);
      expect(parseCurrencyInput('$ 12,500.75')).toBe(12500.75);
    });

    it('parses European/Spanish pasted strings like 1.000,50 or 1.000,00', () => {
      expect(parseCurrencyInput('1.000,00')).toBe(1000);
      expect(parseCurrencyInput('1.000,50')).toBe(1000.5);
      expect(parseCurrencyInput('25.400,25')).toBe(25400.25);
    });

    it('parses comma-only decimal like 850,50', () => {
      expect(parseCurrencyInput('850,50')).toBe(850.5);
    });

    it('returns empty string for blank or non-numeric input', () => {
      expect(parseCurrencyInput('')).toBe('');
      expect(parseCurrencyInput('   ')).toBe('');
    });
  });

  describe('formatCurrencyInput (as-you-type)', () => {
    it('inserts thousands commas while typing digits', () => {
      expect(formatCurrencyInput('1000')).toBe('1,000');
      expect(formatCurrencyInput('1234567')).toBe('1,234,567');
    });

    it('preserves trailing decimal point and up to 2 decimal digits while typing', () => {
      expect(formatCurrencyInput('1000.')).toBe('1,000.');
      expect(formatCurrencyInput('1000.5')).toBe('1,000.5');
      expect(formatCurrencyInput('1000.567')).toBe('1,000.56');
    });

    it('strips leading zeros except before decimal point', () => {
      expect(formatCurrencyInput('00850')).toBe('850');
      expect(formatCurrencyInput('0.50')).toBe('0.50');
      expect(formatCurrencyInput('0')).toBe('0');
    });

    it('normalizes pasted 1.000,50 to 1,000.50', () => {
      expect(formatCurrencyInput('1.000,50')).toBe('1,000.50');
    });
  });

  describe('formatCurrencyOnBlur', () => {
    it('formats numeric values to exact 2 decimals with thousands commas', () => {
      expect(formatCurrencyOnBlur(1000)).toBe('1,000.00');
      expect(formatCurrencyOnBlur(850.5)).toBe('850.50');
      expect(formatCurrencyOnBlur(0)).toBe('0.00');
      expect(formatCurrencyOnBlur('1234.5')).toBe('1,234.50');
    });

    it('returns empty string for empty or nullish input', () => {
      expect(formatCurrencyOnBlur('')).toBe('');
      expect(formatCurrencyOnBlur(null)).toBe('');
      expect(formatCurrencyOnBlur(undefined)).toBe('');
    });
  });
});
