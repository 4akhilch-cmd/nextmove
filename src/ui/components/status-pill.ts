/**
 * @module ui/components/status-pill
 * Visible AI availability indicator: "AI: live" or "AI: offline fallback" (SPEC section 2).
 */
import { AI_MODE_LABEL } from '../constants';
import { el } from '../dom';
import type { AiMode } from '../types';

/** Renders the polite status pill showing Gemini vs offline fallback state. */
export function renderStatusPill(mode: AiMode): HTMLSpanElement {
  return el(
    'span',
    {
      class: `status-pill status-pill--${mode}`,
      role: 'status',
      'aria-live': 'polite',
    },
    el('span', { class: 'status-dot', 'aria-hidden': 'true' }),
    AI_MODE_LABEL[mode],
  );
}
