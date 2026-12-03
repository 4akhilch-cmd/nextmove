/**
 * @module core/dates
 * Pure calendar helpers on ISO `YYYY-MM-DD` strings. All arithmetic uses UTC
 * so results never depend on the machine's time zone; callers pass the
 * student's local calendar date.
 */
import { MINUTES_PER_DAY, MINUTES_PER_HOUR, MONTHS_PER_YEAR } from '../config';

/** A calendar date with a 1-based month. */
export interface CalendarDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

/** A local wall-clock time. */
export interface ClockTime {
  readonly hour: number;
  readonly minute: number;
}

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const PAD_TWO = 2;
const PAD_FOUR = 4;
const SUNDAY = 0;
const MONDAY_SHIFT = 6;

/** Left-pads a non-negative integer with zeros. */
function pad(value: number, width: number = PAD_TWO): string {
  return String(value).padStart(width, '0');
}

/**
 * Parses and validates an ISO `YYYY-MM-DD` date.
 * @throws RangeError when the string is malformed or not a real date.
 */
export function parseIsoDate(iso: string): CalendarDate {
  const match = ISO_DATE_PATTERN.exec(iso);
  if (!match) throw new RangeError(`Invalid ISO date: ${iso}`);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
    throw new RangeError(`Invalid ISO date: ${iso}`);
  }
  return { year, month, day };
}

/** Formats a calendar date as `YYYY-MM-DD`. */
export function formatIsoDate(date: CalendarDate): string {
  return `${pad(date.year, PAD_FOUR)}-${pad(date.month)}-${pad(date.day)}`;
}

/** Converts an ISO date to a UTC `Date` at midnight. */
function toUtc(iso: string): Date {
  const { year, month, day } = parseIsoDate(iso);
  return new Date(Date.UTC(year, month - 1, day));
}

/** Converts a UTC `Date` back to an ISO date string. */
function fromUtc(date: Date): string {
  return formatIsoDate({
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  });
}

/** Adds (or subtracts) whole days to an ISO date. */
export function addDays(iso: string, days: number): string {
  const date = toUtc(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return fromUtc(date);
}

/** Returns the Monday that starts the week containing `iso`. */
export function startOfWeek(iso: string): string {
  const weekday = toUtc(iso).getUTCDay();
  const back = weekday === SUNDAY ? MONDAY_SHIFT : weekday - 1;
  return addDays(iso, -back);
}

/**
 * Months from `currentMonth` until the nearest month in `months` (0 = this month).
 * @throws RangeError when `months` is empty.
 */
export function monthsUntilNext(months: readonly number[], currentMonth: number): number {
  if (months.length === 0) throw new RangeError('At least one month is required');
  return Math.min(
    ...months.map(
      (m) => (((m - currentMonth) % MONTHS_PER_YEAR) + MONTHS_PER_YEAR) % MONTHS_PER_YEAR,
    ),
  );
}

/**
 * Next date that falls in one of the usual months: `today` itself when the
 * current month is a usual month, otherwise the 1st of the nearest one.
 */
export function nextOccurrenceDate(months: readonly number[], today: string): string {
  const { year, month } = parseIsoDate(today);
  const ahead = monthsUntilNext(months, month);
  if (ahead === 0) return today;
  const zeroBased = month - 1 + ahead;
  return formatIsoDate({
    year: year + Math.floor(zeroBased / MONTHS_PER_YEAR),
    month: (zeroBased % MONTHS_PER_YEAR) + 1,
    day: 1,
  });
}

/** Formats an ISO date as compact `YYYYMMDD` (RFC 5545 DATE / Google Calendar). */
export function compactDate(iso: string): string {
  return formatIsoDate(parseIsoDate(iso)).replaceAll('-', '');
}

/** Formats a floating local date-time as `YYYYMMDDTHHMMSS`. */
export function compactDateTime(iso: string, time: ClockTime): string {
  return `${compactDate(iso)}T${pad(time.hour)}${pad(time.minute)}00`;
}

/** Adds minutes to a local date and time, rolling over midnight. */
export function addMinutes(
  iso: string,
  time: ClockTime,
  minutes: number,
): { date: string; time: ClockTime } {
  const total = time.hour * MINUTES_PER_HOUR + time.minute + minutes;
  const dayShift = Math.floor(total / MINUTES_PER_DAY);
  const inDay = total - dayShift * MINUTES_PER_DAY;
  return {
    date: addDays(iso, dayShift),
    time: { hour: Math.floor(inDay / MINUTES_PER_HOUR), minute: inDay % MINUTES_PER_HOUR },
  };
}

/** Formats an instant as a UTC RFC 5545 timestamp `YYYYMMDDTHHMMSSZ`. */
export function compactUtcTimestamp(now: Date): string {
  const date = `${pad(now.getUTCFullYear(), PAD_FOUR)}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}`;
  return `${date}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
}
