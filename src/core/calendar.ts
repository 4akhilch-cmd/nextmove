/**
 * @module core/calendar
 * Builds Google Calendar event-template links (`action=TEMPLATE`) for
 * opportunities (all-day reminder in the usual application month) and weekly
 * plan tasks (SPEC section 3).
 */
import { APP_NAME, GOOGLE_CALENDAR, ICS } from '../config';
import type { Opportunity } from '../data/schemas';
import {
  addDays,
  addMinutes,
  compactDate,
  compactDateTime,
  nextOccurrenceDate,
  type ClockTime,
} from './dates';
import { formatUsualMonths } from './match';
import type { WeeklyTask } from './planner';

/** Removes ASCII control characters (except newlines) and trims to a max length. */
function cleanText(value: string, maxLength: number): string {
  let out = '';
  for (const ch of value) {
    const code = ch.charCodeAt(0);
    if (ch === '\n' || (code >= 0x20 && code !== 0x7f)) out += ch;
  }
  return out.trim().slice(0, maxLength);
}

/** Builds a Google Calendar `action=TEMPLATE` URL with encoded query parameters. */
function buildTemplateUrl(title: string, dates: string, details: string): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: cleanText(title, GOOGLE_CALENDAR.maxTitleLength),
    dates,
    details: cleanText(details, GOOGLE_CALENDAR.maxDetailsLength),
  });
  return `${GOOGLE_CALENDAR.baseUrl}?${params.toString()}`;
}

/**
 * Creates a Google Calendar link for an opportunity reminder placed in its
 * nearest usual application month (never an invented deadline).
 */
export function opportunityCalendarUrl(opportunity: Opportunity, today: string): string {
  const startDate = nextOccurrenceDate(opportunity.usualMonths, today);
  const endDate = addDays(startDate, 1);
  const months = formatUsualMonths(opportunity.usualMonths);
  const title = `Check ${opportunity.name} (${opportunity.organiser})`;
  const details = [
    `Usual application window: ${months} (verify exact dates on the official site).`,
    `Eligibility: ${opportunity.eligibility}`,
    `Official site: ${opportunity.url}`,
  ].join('\n');
  return buildTemplateUrl(title, `${compactDate(startDate)}/${compactDate(endDate)}`, details);
}

/** Creates a Google Calendar link for a single weekly task at a local wall-clock time. */
export function taskCalendarUrl(task: WeeklyTask, startTime: ClockTime = ICS.defaultStart): string {
  const end = addMinutes(task.scheduledDate, startTime, task.minutes);
  const dates = `${compactDateTime(task.scheduledDate, startTime)}/${compactDateTime(end.date, end.time)}`;
  const title = `${APP_NAME}: ${task.title}`;
  const detailLines = [
    task.detail,
    `Category: ${task.category} (${String(task.minutes)} min)`,
    ...(task.resourceUrl ? [`Resource: ${task.resourceUrl}`] : []),
  ];
  return buildTemplateUrl(title, dates, detailLines.join('\n'));
}
