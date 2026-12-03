import { describe, it, expect } from 'vitest';
import {
  formatEcuadorDateYMD,
  formatEcuadorDate,
  displayToIsoDate,
  getEcuadorPresetRange,
  maskDateInput,
} from '../date';

describe('formatEcuadorDateYMD', () => {
  it('should correctly format date in Ecuador timezone even for late evening timestamps', () => {
    // 21:45 in Ecuador on Oct 21 = 02:45 UTC on Oct 22
    const eveningDate = new Date('2026-10-22T02:45:00.000Z');
    expect(formatEcuadorDateYMD(eveningDate)).toBe('2026-10-21');
  });

  it('should format calendar date without 1-day rollback', () => {
    const morningDate = new Date('2026-10-21T14:30:00.000Z');
    expect(formatEcuadorDateYMD(morningDate)).toBe('2026-10-21');
  });

  it('should format local display date correctly', () => {
    const eveningDate = new Date('2026-10-22T02:45:00.000Z');
    expect(formatEcuadorDate(eveningDate)).toBe('21/10/2026');
  });
});

describe('maskDateInput', () => {
  it('formats continuous digits without slashes', () => {
    expect(maskDateInput('21102026')).toBe('21/10/2026');
    expect(maskDateInput('2110')).toBe('21/10');
    expect(maskDateInput('21')).toBe('21');
  });

  it('preserves year and month when user edits day in place', () => {
    // When user deletes a digit of the day
    expect(maskDateInput('1/10/2026')).toBe('1/10/2026');
    expect(maskDateInput('/10/2026')).toBe('/10/2026');
    // When user replaces day with 15
    expect(maskDateInput('15/10/2026')).toBe('15/10/2026');
    // When user types in day without selecting, it does not bleed into month or cut off the year
    expect(maskDateInput('121/10/2026')).toBe('12/10/2026');
  });

  it('preserves day and year when user edits month in place', () => {
    expect(maskDateInput('21/0/2026')).toBe('21/0/2026');
    expect(maskDateInput('21/02/2026')).toBe('21/02/2026');
    expect(maskDateInput('21//2026')).toBe('21//2026');
  });

  it('preserves day and month when user edits year in place', () => {
    expect(maskDateInput('21/10/2025')).toBe('21/10/2025');
    expect(maskDateInput('21/10/20')).toBe('21/10/20');
  });
});

describe('displayToIsoDate', () => {
  it('converts valid calendar dates to ISO', () => {
    expect(displayToIsoDate('29/02/2024')).toBe('2024-02-29');
    expect(displayToIsoDate('31/03/2026')).toBe('2026-03-31');
  });

  it('rejects nonexistent calendar dates like 31/02/2026 or 29/02/2026', () => {
    expect(displayToIsoDate('31/02/2026')).toBe('');
    expect(displayToIsoDate('29/02/2026')).toBe('');
    expect(displayToIsoDate('31/04/2026')).toBe('');
  });
});

describe('getEcuadorPresetRange', () => {
  it('computes Ecuador month and lastMonth ranges without timezone shift', () => {
    // 2026-06-01T02:00:00Z is 2026-05-31 21:00:00 in America/Guayaquil
    const may31EveningEc = new Date('2026-06-01T02:00:00.000Z');
    expect(getEcuadorPresetRange('month', may31EveningEc)).toEqual({
      startDate: '2026-05-01',
      endDate: '2026-05-31',
    });
    expect(getEcuadorPresetRange('lastMonth', may31EveningEc)).toEqual({
      startDate: '2026-04-01',
      endDate: '2026-04-30',
    });
    // 3 months before May 31 must clamp to Feb 28 (no JS rollover to Mar 3)
    expect(getEcuadorPresetRange('quarter', may31EveningEc)).toEqual({
      startDate: '2026-02-28',
      endDate: '2026-05-31',
    });
  });
});

