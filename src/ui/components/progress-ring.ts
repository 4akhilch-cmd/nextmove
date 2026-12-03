/**
 * @module ui/components/progress-ring
 * Accessible circular progress indicator with `role="progressbar"` and full ARIA
 * value attributes. Uses SVG presentation attributes so no inline CSS is needed.
 */
import { RING_GEOMETRY } from '../constants';
import { el, svgEl } from '../dom';

/** Clamps a percentage to [0, 100] and rounds to an integer for display. */
function clampPercent(raw: number): number {
  return Math.max(RING_GEOMETRY.minPercent, Math.min(RING_GEOMETRY.maxPercent, Math.round(raw)));
}

/** Builds the decorative SVG progress ring track and active arc. */
function buildRingSvg(clamped: number): SVGSVGElement {
  const offset = RING_GEOMETRY.circumference * (1 - clamped / RING_GEOMETRY.maxPercent);
  const common = {
    cx: RING_GEOMETRY.center,
    cy: RING_GEOMETRY.center,
    r: RING_GEOMETRY.radius,
    'stroke-width': RING_GEOMETRY.strokeWidth,
  };
  return svgEl(
    'svg',
    {
      class: 'progress-ring-svg',
      viewBox: RING_GEOMETRY.viewBox,
      'aria-hidden': 'true',
      focusable: 'false',
    },
    svgEl('circle', { ...common, class: 'progress-ring-track' }),
    svgEl('circle', {
      ...common,
      class: 'progress-ring-fill',
      'stroke-dasharray': RING_GEOMETRY.circumference.toFixed(2),
      'stroke-dashoffset': offset.toFixed(2),
    }),
  );
}

/**
 * Renders an accessible progress ring (`role="progressbar"`).
 * The visual SVG ring is `aria-hidden="true"`; values are exposed via ARIA and visible text.
 */
export function renderProgressRing(
  percent: number,
  label: string,
  size: 'md' | 'sm' = 'md',
): HTMLDivElement {
  const clamped = clampPercent(percent);
  return el(
    'div',
    {
      class: size === 'sm' ? 'progress-ring progress-ring--sm' : 'progress-ring',
      role: 'progressbar',
      'aria-label': label,
      'aria-valuemin': RING_GEOMETRY.minPercent,
      'aria-valuemax': RING_GEOMETRY.maxPercent,
      'aria-valuenow': clamped,
      'aria-valuetext': `${String(clamped)}% ${label.toLowerCase()}`,
    },
    buildRingSvg(clamped),
    el(
      'div',
      { class: 'progress-ring-center', 'aria-hidden': 'true' },
      el('span', { class: 'progress-ring-value' }, `${String(clamped)}%`),
      el('span', { class: 'progress-ring-label' }, label),
    ),
  );
}
