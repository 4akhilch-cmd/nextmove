import { describe, expect, it } from 'vitest';
import { escapeIcsText, exportWeeklyPlanToIcs, foldIcsLine } from '../../src/core/ics';
import type { WeeklyPlan } from '../../src/core/planner';

const encoder = new TextEncoder();

const samplePlan: WeeklyPlan = {
  weekNumber: 1,
  weekStart: '2026-11-30',
  weekEnd: '2026-12-06',
  totalMinutes: 180,
  loadFactor: 1,
  learnOnly: false,
  tasks: [
    {
      id: 'w1-t1-learn',
      category: 'learn',
      title: 'Study Automated testing, pytest; basics\\advanced',
      detail:
        'Line one\r\nLine two with a very long description that will definitely exceed seventy-five UTF-8 octets when folded cleanly into multiple RFC 5545 lines.',
      minutes: 90,
      scheduledDate: '2026-11-30',
      done: false,
      resourceUrl: 'https://docs.pytest.org/en/stable/getting-started.html',
    },
    {
      id: 'w1 t2/build',
      category: 'build',
      title: 'Campus Events API: milestone 1',
      detail: 'Build CRUD endpoints.',
      minutes: 90,
      scheduledDate: '2026-12-02',
      done: false,
    },
  ],
};

describe('core/ics', () => {
  it('escapes RFC 5545 characters, strips control chars and caps text length', () => {
    expect(escapeIcsText('a\\b;c,d\r\ne\rf\ng')).toBe('a\\\\b\\;c\\,d\\ne\\nf\\ng');
    expect(escapeIcsText('clean\x00\x07\x1b\x7ftext')).toBe('cleantext');
    expect(escapeIcsText('x'.repeat(2000))).toHaveLength(1000);
  });

  it('folds lines to <= 75 UTF-8 octets without splitting multi-byte code points', () => {
    expect(foldIcsLine('SUMMARY:Short line')).toBe('SUMMARY:Short line');

    const ascii = `DESCRIPTION:${'a'.repeat(180)}`;
    const foldedAscii = foldIcsLine(ascii);
    for (const part of foldedAscii.split('\r\n')) {
      expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
    }
    expect(foldedAscii.replaceAll('\r\n ', '')).toBe(ascii);

    // Multi-byte UTF-8 (Devanagari & emoji: 3-4 bytes each)
    const unicode = `SUMMARY:${'नमस्ते🚀'.repeat(20)}`;
    const foldedUnicode = foldIcsLine(unicode);
    for (const part of foldedUnicode.split('\r\n')) {
      expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
      // No replacement characters from broken surrogates
      expect(part.includes('\uFFFD')).toBe(false);
    }
    expect(foldedUnicode.replaceAll('\r\n ', '')).toBe(unicode);
  });

  it('exports a valid RFC 5545 calendar with CRLF endings, UIDs, folded lines and midnight rollover', () => {
    const ics = exportWeeklyPlanToIcs(samplePlan, {
      now: new Date('2026-11-30T10:00:00Z'),
      startTime: { hour: 23, minute: 0 },
    });

    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replaceAll('\r\n', '')).not.toContain('\n');

    const lines = ics.slice(0, -2).split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines.at(-1)).toBe('END:VCALENDAR');
    for (const line of lines) {
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    }

    const unfolded = ics.replaceAll('\r\n ', '');
    expect(unfolded).toContain('PRODID:-//NextMove//Weekly Plan//EN');
    expect(unfolded).toContain('DTSTAMP:20261130T100000Z');
    expect(unfolded).toContain('UID:w1-t1-learn-2026-11-30@nextmove.app');
    expect(unfolded).toContain('UID:w1-t2-build-2026-11-30@nextmove.app');
    // 23:00 + 90 min -> next day 00:30
    expect(unfolded).toContain('DTSTART:20261130T230000');
    expect(unfolded).toContain('DTEND:20261201T003000');
    expect(unfolded).toContain('SUMMARY:Study Automated testing\\, pytest\\; basics\\\\advanced');
    expect(unfolded).toContain('Resource: https://docs.pytest.org/en/stable/getting-started.html');
    expect(unfolded).toContain('CATEGORIES:LEARN');
    expect(unfolded).toContain('CATEGORIES:BUILD');

    // Uses default start time when omitted
    const defaultStartIcs = exportWeeklyPlanToIcs(samplePlan, {
      now: new Date('2026-11-30T10:00:00Z'),
    });
    expect(defaultStartIcs).toContain('DTSTART:20261130T180000');
  });
});
