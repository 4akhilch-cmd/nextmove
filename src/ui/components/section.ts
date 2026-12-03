/**
 * @module ui/components/section
 * Guided step `<section>` wrapper with its own focusable `<h2>` (SPEC section 1 & 6),
 * editorial folio line (`§ 03 — Skill gap · p. 03`) and optional back/next navigation.
 */
import { STEP_META, TOTAL_STEPS_LABEL } from '../constants';
import { el, type DomChild } from '../dom';
import type { StepId } from '../types';
import { renderButton } from './button';
import { renderFolio } from './sketch';

/** Options for rendering a step `<section>`. */
export interface StepSectionOptions {
  readonly step: StepId;
  readonly heading: string;
  readonly lead?: string;
  readonly backStep?: StepId;
  readonly nextStep?: StepId;
  readonly nextLabel?: string;
  readonly children: readonly DomChild[];
}

/** Renders the bottom back/next step navigation bar. */
function renderStepNav(opts: StepSectionOptions): HTMLElement | null {
  if (!opts.backStep && !opts.nextStep) return null;
  const back = opts.backStep
    ? renderButton({
        label: `Back: ${STEP_META[opts.backStep].label}`,
        icon: 'arrow-left',
        action: 'navigate',
        data: { step: opts.backStep },
      })
    : el('span');
  const next = opts.nextStep
    ? renderButton({
        label: opts.nextLabel ?? `Next: ${STEP_META[opts.nextStep].label}`,
        variant: 'primary',
        trailingIcon: 'arrow-right',
        action: 'navigate',
        data: { step: opts.nextStep },
      })
    : null;
  return el('nav', { class: 'step-nav', 'aria-label': 'Step navigation' }, back, next);
}

/**
 * Renders one journey step as `<section aria-labelledby="...">` with a single
 * focusable `<h2 tabindex="-1">` so `focusStepHeading()` works reliably.
 */
export function renderStepSection(opts: StepSectionOptions): HTMLElement {
  const headingId = `step-heading-${opts.step}`;
  const meta = STEP_META[opts.step];
  const header = el(
    'header',
    { class: 'step-header' },
    renderFolio(meta.num, meta.label, `${meta.num}/${TOTAL_STEPS_LABEL}`),
    el('h2', { id: headingId, tabindex: '-1' }, opts.heading),
    opts.lead ? el('p', { class: 'step-lead' }, opts.lead) : null,
  );
  return el(
    'section',
    { class: 'step-section', 'aria-labelledby': headingId, 'data-step-section': opts.step },
    header,
    ...opts.children,
    renderStepNav(opts),
  );
}
