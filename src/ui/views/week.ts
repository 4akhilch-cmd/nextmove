/**
 * @module ui/views/week
 * Screen 6 ("The Sketchbook"): This week as a ruled notebook planner page with
 * dated rows, yellow highlighter on the current task, pencil strike-through on
 * done tasks, secondary blue-ink calendar/ICS links, and check-in proof marks.
 */
import { TASK_CATEGORY_LABEL } from '../constants';
import { el } from '../dom';
import { renderButton, renderLinkButton } from '../components/button';
import { renderCard } from '../components/card';
import { renderChip, renderSourceChip } from '../components/chip';
import { renderProgressRing } from '../components/progress-ring';
import { renderStepSection } from '../components/section';
import { renderSkeleton } from '../components/skeleton';
import { renderLabelTag } from '../components/sketch';
import { renderEmptyState } from '../components/states';
import type { TaskVM, WeekHistoryVM, WeekPlanVM, WeekVM } from '../types';
import { renderCheckInPanel } from './checkin';

/** Renders the week summary header card with progress ring and secondary `.ics` button. */
function renderWeekHeader(plan: WeekPlanVM): HTMLElement {
  const wordingBadge =
    plan.wording === 'loading'
      ? renderChip('Wording tasks…', 'neutral')
      : renderSourceChip(plan.wording);
  return renderCard({
    tag: 'div',
    taped: true,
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
            { class: 'mono muted' },
            `${String(plan.done)} of ${String(plan.tasks.length)} tasks · ${plan.budgetLabel} · Load ×${plan.loadFactor.toFixed(1)}`,
          ),
          el('div', { class: 'cluster' }, wordingBadge),
        ),
      ),
      renderButton({
        label: 'Add week to calendar (.ics)',
        variant: 'ghost',
        icon: 'download',
        action: 'download-ics',
      }),
    ],
  });
}

/** Renders the footer row (dated mono stamp and secondary Google Calendar link). */
function renderTaskFoot(task: TaskVM): HTMLDivElement {
  return el(
    'div',
    { class: 'task-foot' },
    el('span', { class: 'mono muted' }, `${task.dayLabel} · ${String(task.minutes)} min`),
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

/** Renders one dated planner row: highlighted when current, pencil-struck when done. */
function renderTaskItem(task: TaskVM, isCurrent: boolean): HTMLLIElement {
  const checkbox = el('input', {
    type: 'checkbox',
    id: `task-${task.id}`,
    class: 'task-checkbox',
    checked: task.done,
    'data-change': 'toggle-task',
    'data-task-id': task.id,
  });
  const titleRow = el(
    'span',
    { class: 'task-title-row' },
    el('span', { class: 'task-title' }, task.title),
    isCurrent ? renderLabelTag('Next up', 'pen') : null,
  );
  const cls = task.done
    ? 'task-item task-item--done'
    : isCurrent
      ? 'task-item task-item--current'
      : 'task-item';
  return el(
    'li',
    { class: cls },
    el(
      'div',
      { class: 'task-top' },
      el(
        'label',
        { class: 'task-check-label', for: `task-${task.id}` },
        checkbox,
        el('span', { class: 'stack' }, titleRow, el('span', { class: 'task-detail' }, task.detail)),
      ),
      renderChip(TASK_CATEGORY_LABEL[task.category], task.category),
    ),
    renderTaskFoot(task),
  );
}

/** Renders one week entry in the notebook log timeline. */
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
        entry.current ? renderLabelTag('Current', 'pen') : null,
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

/** Renders the week history log block. */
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

/** Renders the ruled planner sheet containing dated weekly task rows. */
function renderPlannerSheet(plan: WeekPlanVM): HTMLElement {
  if (plan.wording === 'loading') {
    return renderSkeleton('Preparing your weekly tasks…', 'cards', 3);
  }
  if (plan.tasks.length === 0) {
    return renderEmptyState({
      title: 'No tasks scheduled yet',
      message: 'Pick a target role and project to generate this week’s 3–5 tasks.',
    });
  }
  const currentId = plan.tasks.find((t) => !t.done)?.id ?? null;
  return el(
    'div',
    { class: 'planner-page stack' },
    el(
      'div',
      { class: 'card-header' },
      renderLabelTag(`Planner · ${plan.rangeLabel}`),
      el('span', { class: 'mono muted' }, 'Highlighted = next up · Struck = done'),
    ),
    el(
      'ul',
      { class: 'task-list' },
      ...plan.tasks.map((t) => renderTaskItem(t, t.id === currentId)),
    ),
  );
}

/** Renders Screen 6 (This week — the personal career agent). */
export function renderWeek(vm: WeekVM): HTMLElement {
  return renderStepSection({
    step: 'week',
    heading: 'This week’s moves',
    lead: 'Rules set the counts, minutes and categories; Gemini makes each task clear and actionable.',
    backStep: 'polish',
    children: [
      renderWeekHeader(vm.plan),
      el('div', { 'aria-live': 'polite' }, renderPlannerSheet(vm.plan)),
      renderCheckInPanel(vm.checkIn, vm.reroute),
      renderHistory(vm.history),
    ],
  });
}
