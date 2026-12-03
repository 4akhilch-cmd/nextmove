/**
 * @module ui/components/stepper
 * Guided 7-step journey navigation landmark with opening-book move numbers
 * and clear `aria-current="step"` / `aria-disabled` semantics.
 */
import { STEP_META } from '../constants';
import { el, srOnly } from '../dom';
import type { StepVM } from '../types';
import { renderIcon } from './icon';

/** Screen-reader state suffix for each step. */
function stateHint(step: StepVM): string {
  if (step.state === 'done') return ' (completed)';
  if (step.state === 'locked') return ' (locked until earlier steps are done)';
  return '';
}

/** Renders one ordered step button inside the stepper list. */
function renderStepItem(step: StepVM): HTMLLIElement {
  const meta = STEP_META[step.id];
  const isCurrent = step.state === 'current';
  const isLocked = step.state === 'locked';
  const marker = el(
    'span',
    { class: 'stepper-marker', 'aria-hidden': 'true' },
    step.state === 'done' ? renderIcon('check', 'sm') : meta.num,
  );
  const button = el(
    'button',
    {
      type: 'button',
      class: 'stepper-btn',
      'data-action': 'navigate',
      'data-step': step.id,
      'data-state': step.state,
      'aria-current': isCurrent ? 'step' : undefined,
      'aria-disabled': isLocked ? 'true' : undefined,
      disabled: isLocked,
    },
    marker,
    el('span', { class: 'stepper-label' }, step.label),
    stateHint(step) ? srOnly(stateHint(step)) : null,
  );
  return el('li', { class: 'stepper-item' }, button);
}

/** Renders the `<nav>` stepper landmark for the guided career journey. */
export function renderStepper(steps: readonly StepVM[]): HTMLElement {
  return el(
    'nav',
    { class: 'stepper', 'aria-label': 'Career plan steps' },
    el('ol', { class: 'stepper-list' }, ...steps.map(renderStepItem)),
  );
}
