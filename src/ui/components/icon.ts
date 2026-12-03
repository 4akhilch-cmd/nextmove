/**
 * @module ui/components/icon
 * Decorative monochrome SVG icons styled via CSS mask so they automatically
 * inherit `currentColor` in light, dark and forced-colours modes.
 */
import type { IconName } from '../constants';
import { el } from '../dom';

/** Renders a decorative monochrome icon span (`aria-hidden="true"`). */
export function renderIcon(name: IconName, size: 'md' | 'sm' = 'md'): HTMLSpanElement {
  const cls = size === 'sm' ? `icon icon--sm icon--${name}` : `icon icon--${name}`;
  return el('span', { class: cls, 'aria-hidden': 'true' });
}
