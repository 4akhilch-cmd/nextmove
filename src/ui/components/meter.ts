/**
 * @module ui/components/meter
 * Discrete 3-square skill meter (Have / Partial / Missing) and 12-month
 * opportunity window strip. Both pair visual cues with explicit text.
 */
import {
  MONTH_INITIALS,
  SKILL_METER_SQUARES,
  SKILL_STATUS_FILLED,
  SKILL_STATUS_LABEL,
} from '../constants';
import { el } from '../dom';
import type { SkillStatus } from '../types';
import { renderChip } from './chip';

/** Renders a 3-square board meter alongside a text chip ("Have", "Partial", "Missing"). */
export function renderSkillMeter(status: SkillStatus): HTMLDivElement {
  const filled = SKILL_STATUS_FILLED[status];
  const squares: HTMLSpanElement[] = [];
  for (let i = 0; i < SKILL_METER_SQUARES; i += 1) {
    const cls = i < filled ? 'skill-meter-sq skill-meter-sq--filled' : 'skill-meter-sq';
    squares.push(el('span', { class: cls }));
  }
  return el(
    'div',
    { class: `skill-meter skill-meter--${status}` },
    el('span', { class: 'skill-meter-squares', 'aria-hidden': 'true' }, ...squares),
    renderChip(SKILL_STATUS_LABEL[status], status),
  );
}

/**
 * Renders a 12-month decorative strip highlighting usual application months and the
 * current month. Always pair with visible text (`usualMonthsLabel`) for accessibility.
 */
export function renderMonthStrip(
  usualMonths: readonly number[],
  currentMonth: number,
): HTMLDivElement {
  const active = new Set(usualMonths);
  const cells = MONTH_INITIALS.map((initial, idx) => {
    const monthNum = idx + 1;
    const classes = ['month-cell'];
    if (active.has(monthNum)) classes.push('month-cell--active');
    if (monthNum === currentMonth) classes.push('month-cell--now');
    return el('span', { class: classes.join(' ') }, initial);
  });
  return el('div', { class: 'month-strip', 'aria-hidden': 'true' }, ...cells);
}
