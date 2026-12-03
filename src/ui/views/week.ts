/**
 * @module ui/views/week
 * Screen 6: This week (the agent). Progress ring, checkbox task list with
 * learn/build/apply chips and per-task Google Calendar links, `.ics` calendar
 * download, weekly check-in + re-route proposal, and week history timeline.
 */
import { TASK_CATEGORY_LABEL } from '../constants';
import { el } from '../dom';
import { renderButton, renderLinkButton } from '../components/button';
import { renderCard } from '../components/card';
import { renderChip, renderSourceChip } from '../components/chip';
import { renderProgressRing } from '../components/progress-ring';
import { renderStepSection } from '../components/section';
import { renderSkeleton } from '../components/skeleton';
import { renderEmptyState } from '../components/states';
import type { TaskVM, WeekHistoryVM, WeekPlanVM, WeekVM } from '../types';
import { renderCheckInPanel } from './checkin';

/** Renders the week summary header card with progress ring and `.ics` download button. */
function renderWeekHeader(plan: WeekPlanVM): HTMLElement {
  const wordingBadge =
    plan.wording === 'loading'
      ? renderChip('Wording tasks…', 'neutral')
      : renderSourceChip(plan.wording);
  return renderCard({
    tag: 'div',
    className: 'week-header-card',
    children: [
      el(
        'div',
        { class: 'week-summary' },
        renderProgressRing(plan.percent, 'Done'),
        el(
          'div',
          { class: 'stack' },
          el('h3', undefined, `Week ${String(plan.weekNumber)} · ${plan.rangeLabel}`),
          el(
            'p',
            { class: 'notation muted' },
            `${String(plan.done)} of ${String(plan.tasks.length)} tasks · ${plan.budgetLabel} · Load ×${plan.loadFactor.toFixed(1)}`,
          ),
          el('div', { class: 'cluster' }, wordingBadge),
        ),
      ),
      renderButton({
        label: 'Add week to calendar (.ics)',
        variant: 'primary',
        icon: 'download',
        action: 'download-ics',
      }),
    ],
  });
}

/** Renders the footer row (day, minutes and Google Calendar link) of a weekly task. */
function renderTaskFoot(task: TaskVM): HTMLDivElement {
  return el(
    'div',
    { class: 'task-foot' },
    el('span', { class: 'notation muted' }, `${task.dayLabel} · ${String(task.minutes)} min`),
    renderLinkButton({
      label: 'Google Calendar',
      href: task.calendarUrl,
      variant: 'ghost',
      size: 'sm',
      icon: 'calendar',
      external: true,
    }),
  );
}

/** Renders one weekly task checkbox row with category chip and Google Calendar link. */
function renderTaskItem(task: TaskVM): HTMLLIElement {
  const checkbox = el('input', {
    type: 'checkbox',
    id: `task-${task.id}`,
    class: 'task-checkbox',
    checked: task.done,
    'data-change': 'toggle-task',
    'data-task-id': task.id,
  });
  return el(
    'li',
    { class: task.done ? 'task-item task-item--done' : 'task-item' },
    el(
      'div',
      { class: 'task-top' },
      el(
        'label',
        { class: 'task-check-label', for: `task-${task.id}` },
        checkbox,
        el(
          'span',
          { class: 'stack' },
          el('span', { class: 'task-title' }, task.title),
          el('span', { class: 'task-detail' }, task.detail),
        ),
      ),
      renderChip(TASK_CATEGORY_LABEL[task.category], task.category),
    ),
    renderTaskFoot(task),
  );
}

/** Renders one week entry in the knight-hop history timeline. */
function renderHistoryItem(entry: WeekHistoryVM): HTMLLIElement {
  return el(
    'li',
    { class: entry.current ? 'timeline-item timeline-item--current' : 'timeline-item' },
    el(
      'div',
      { class: 'card-header' },
      el('strong', undefined, `Week ${String(entry.weekNumber)} · ${entry.rangeLabel}`),
      el(
        'div',
        { class: 'cluster' },
        entry.current ? renderChip('Current', 'accent') : null,
        renderChip(`${String(entry.percent)}% done`, entry.percent >= 90 ? 'strong' : 'neutral'),
        renderChip(`×${entry.loadFactor.toFixed(1)}`, 'neutral'),
      ),
    ),
    el('progress', {
      class: 'timeline-progress',
      value: entry.percent,
      max: 100,
      'aria-label': `Week ${String(entry.weekNumber)} completion`,
    }),
    el('p', { class: 'muted' }, entry.note),
  );
}

/** Renders the week history timeline block. */
function renderHistory(history: readonly WeekHistoryVM[]): HTMLDivElement {
  if (history.length === 0) {
    return el(
      'div',
      { class: 'stack' },
      el('h3', undefined, 'Week history'),
      renderEmptyState({
        title: 'Your timeline starts this week',
        message: 'Complete a check-in at the end of the week to record your progress.',
      }),
    );
  }
  return el(
    'div',
    { class: 'stack' },
    el('h3', undefined, 'Week history'),
    el('ol', { class: 'timeline' }, ...history.map(renderHistoryItem)),
  );
}

/** Renders Screen 6 (This week — the personal career agent). */
export function renderWeek(vm: WeekVM): HTMLElement {
  const tasksBlock =
    vm.plan.wording === 'loading'
      ? renderSkeleton('Preparing your weekly tasks…', 'cards', 3)
      : vm.plan.tasks.length > 0
        ? el('ul', { class: 'task-list' }, ...vm.plan.tasks.map(renderTaskItem))
        : renderEmptyState({
            title: 'No tasks scheduled yet',
            message: 'Pick a target role and project to generate this week’s 3–5 tasks.',
          });
  return renderStepSection({
    step: 'week',
    heading: 'This week’s moves',
    lead: 'Rules set the counts, minutes and categories; Gemini makes each task clear and actionable.',
    backStep: 'polish',
    children: [
      renderWeekHeader(vm.plan),
      el('div', { 'aria-live': 'polite' }, tasksBlock),
      renderCheckInPanel(vm.checkIn, vm.reroute),
      renderHistory(vm.history),
    ],
  });
}
