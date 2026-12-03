import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMinutes,
  compactDate,
  compactDateTime,
  compactUtcTimestamp,
  formatIsoDate,
  monthsUntilNext,
  nextOccurrenceDate,
  parseIsoDate,
  startOfWeek,
} from '../../src/core/dates';

describe('core/dates', () => {
  it('parses and formats valid ISO dates and rejects invalid ones', () => {
    expect(parseIsoDate('2026-12-03')).toEqual({ year: 2026, month: 12, day: 3 });
    expect(parseIsoDate('2024-02-29')).toEqual({ year: 2024, month: 2, day: 29 });
    expect(formatIsoDate({ year: 2026, month: 3, day: 7 })).toBe('2026-03-07');

    expect(() => parseIsoDate('2026-2-03')).toThrow(RangeError);
    expect(() => parseIsoDate('not-a-date')).toThrow(RangeError);
    expect(() => parseIsoDate('2025-02-29')).toThrow(RangeError);
    expect(() => parseIsoDate('2026-13-01')).toThrow(RangeError);
    expect(() => parseIsoDate('2026-04-31')).toThrow(RangeError);
  });

  it('adds positive and negative days across month and year boundaries', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });

  it('finds the Monday starting the week for any day of the week', () => {
    // 2026-11-30 is Monday, 2026-12-03 is Thursday, 2026-12-06 is Sunday
    expect(startOfWeek('2026-11-30')).toBe('2026-11-30');
    expect(startOfWeek('2026-12-03')).toBe('2026-11-30');
    expect(startOfWeek('2026-12-06')).toBe('2026-11-30');
  });

  it('computes months until the next usual month, wrapping across years', () => {
    expect(monthsUntilNext([3, 4], 3)).toBe(0);
    expect(monthsUntilNext([3, 4], 1)).toBe(2);
    expect(monthsUntilNext([3, 4], 11)).toBe(4);
    expect(monthsUntilNext([12, 1], 11)).toBe(1);
    expect(() => monthsUntilNext([], 5)).toThrow(RangeError);
  });

  it('returns today when already in a usual month, or 1st of the nearest upcoming month', () => {
    expect(nextOccurrenceDate([3, 4], '2026-03-15')).toBe('2026-03-15');
    expect(nextOccurrenceDate([3, 4], '2026-01-20')).toBe('2026-03-01');
    expect(nextOccurrenceDate([3, 4], '2026-11-20')).toBe('2027-03-01');
  });

  it('formats compact dates, date-times, UTC timestamps and minute rollovers', () => {
    expect(compactDate('2026-12-03')).toBe('20261203');
    expect(compactDateTime('2026-12-03', { hour: 9, minute: 5 })).toBe('20261203T090500');
    expect(compactUtcTimestamp(new Date('2026-12-03T08:04:09Z'))).toBe('20261203T080409Z');

    expect(addMinutes('2026-12-03', { hour: 18, minute: 30 }, 45)).toEqual({
      date: '2026-12-03',
      time: { hour: 19, minute: 15 },
    });
    expect(addMinutes('2026-12-31', { hour: 23, minute: 30 }, 60)).toEqual({
      date: '2027-01-01',
      time: { hour: 0, minute: 30 },
    });
  });
});
