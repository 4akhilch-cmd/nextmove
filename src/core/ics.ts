/**
 * @module core/ics
 * RFC 5545 iCalendar (.ics) exporter for a weekly plan.
 * Escapes special characters, strips unsafe control chars, and folds every
 * content line to at most 75 UTF-8 octets using CRLF + single space.
 */
import { ICS } from '../config';
import { addMinutes, compactDateTime, compactUtcTimestamp, type ClockTime } from './dates';
import type { WeeklyPlan, WeeklyTask } from './planner';

const CRLF = '\r\n';
const encoder = new TextEncoder();

/** Options for {@link exportWeeklyPlanToIcs}. */
export interface IcsExportOptions {
  /** Timestamp used for DTSTAMP (pass an explicit Date for deterministic output). */
  readonly now: Date;
  /** Default local start time for each task event. */
  readonly startTime?: ClockTime;
}

/** Strips non-printable ASCII control characters (except LF/CR) to prevent header injection. */
function stripControlChars(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    const keep = ch === '\n' || ch === '\r' || (code >= 0x20 && code !== 0x7f);
    if (keep) out += ch;
  }
  return out;
}

/**
 * Escapes a TEXT value per RFC 5545 section 3.3.11 (`\`, `;`, `,`, newlines)
 * and caps length to protect against oversized untrusted input.
 */
export function escapeIcsText(value: string): string {
  const clean = stripControlChars(value).slice(0, ICS.maxTextLength);
  return clean
    .replaceAll('\\', '\\\\')
    .replaceAll('\r\n', '\n')
    .replaceAll('\r', '\n')
    .replaceAll('\n', '\\n')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,');
}

/**
 * Folds a single RFC 5545 content line so no line exceeds `maxOctets` UTF-8
 * bytes (75 by default), splitting only on full Unicode code points.
 */
export function foldIcsLine(line: string, maxOctets: number = ICS.maxLineOctets): string {
  if (encoder.encode(line).length <= maxOctets) return line;
  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;
  let limit = maxOctets;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (currentBytes + bytes > limit && current.length > 0) {
      chunks.push(current);
      current = char;
      currentBytes = bytes;
      limit = Math.max(1, maxOctets - 1);
    } else {
      current += char;
      currentBytes += bytes;
    }
  }
  if (current.length > 0) chunks.push(current);
  return chunks.join(`${CRLF} `);
}

/** Sanitises an identifier for safe use inside an RFC 5545 UID. */
function safeUidPart(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, '-');
}

/** Formats one weekly task as RFC 5545 VEVENT lines. */
function buildEventLines(
  task: WeeklyTask,
  plan: WeeklyPlan,
  dtStamp: string,
  startTime: ClockTime,
): string[] {
  const end = addMinutes(task.scheduledDate, startTime, task.minutes);
  const description = task.resourceUrl
    ? `${task.detail}\nResource: ${task.resourceUrl}`
    : task.detail;
  const uid = `${safeUidPart(task.id)}-${safeUidPart(plan.weekStart)}@${ICS.uidDomain}`;
  return [
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${compactDateTime(task.scheduledDate, startTime)}`,
    `DTEND:${compactDateTime(end.date, end.time)}`,
    `SUMMARY:${escapeIcsText(task.title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `CATEGORIES:${escapeIcsText(task.category.toUpperCase())}`,
    'END:VEVENT',
  ];
}

/** Exports a weekly plan to a valid RFC 5545 `.ics` string with CRLF endings. */
export function exportWeeklyPlanToIcs(plan: WeeklyPlan, options: IcsExportOptions): string {
  const dtStamp = compactUtcTimestamp(options.now);
  const startTime = options.startTime ?? ICS.defaultStart;
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${ICS.prodId}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(ICS.calendarName)}`,
    ...plan.tasks.flatMap((task) => buildEventLines(task, plan, dtStamp, startTime)),
    'END:VCALENDAR',
  ];
  return `${lines.map((line) => foldIcsLine(line)).join(CRLF)}${CRLF}`;
}
