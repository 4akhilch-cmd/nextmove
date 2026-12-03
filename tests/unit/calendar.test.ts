import { describe, expect, it } from 'vitest';
import { opportunityCalendarUrl, taskCalendarUrl } from '../../src/core/calendar';
import type { WeeklyTask } from '../../src/core/planner';
import { OPPORTUNITIES } from '../../src/data';

describe('core/calendar', () => {
  const gsoc = OPPORTUNITIES.find((o) => o.id === 'google-summer-of-code')!;

  it('builds a Google Calendar all-day reminder in the nearest usual month', () => {
    const url = new URL(opportunityCalendarUrl(gsoc, '2026-12-03'));
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
    expect(url.searchParams.get('dates')).toBe('20270301/20270302');
    expect(url.searchParams.get('text')).toContain('Google Summer of Code');
    const details = url.searchParams.get('details') ?? '';
    expect(details).toContain('March, April');
    expect(details).toContain('verify exact dates');
    expect(details).toContain(gsoc.url);

    // When already in a usual month, uses today
    const inMonth = new URL(opportunityCalendarUrl(gsoc, '2026-03-14'));
    expect(inMonth.searchParams.get('dates')).toBe('20260314/20260315');
  });

  it('builds a Google Calendar timed link for a weekly task with default and custom times', () => {
    const task: WeeklyTask = {
      id: 'w1-t1-learn',
      category: 'learn',
      title: 'Study Automated testing\x07',
      detail: 'Work through pytest docs.',
      minutes: 90,
      scheduledDate: '2026-11-30',
      done: false,
      resourceUrl: 'https://docs.pytest.org/en/stable/getting-started.html',
    };

    const defaultUrl = new URL(taskCalendarUrl(task));
    expect(defaultUrl.searchParams.get('action')).toBe('TEMPLATE');
    expect(defaultUrl.searchParams.get('dates')).toBe('20261130T180000/20261130T193000');
    expect(defaultUrl.searchParams.get('text')).toBe('NextMove: Study Automated testing');
    expect(defaultUrl.searchParams.get('details')).toContain('Resource: https://docs.pytest.org');

    const lateTask: WeeklyTask = {
      ...task,
      title: 'X'.repeat(300),
      resourceUrl: undefined,
    };
    const lateUrl = new URL(taskCalendarUrl(lateTask, { hour: 23, minute: 30 }));
    expect(lateUrl.searchParams.get('dates')).toBe('20261130T233000/20261201T010000');
    expect((lateUrl.searchParams.get('text') ?? '').length).toBeLessThanOrEqual(120);
    expect(lateUrl.searchParams.get('details')).not.toContain('Resource:');
  });
});
