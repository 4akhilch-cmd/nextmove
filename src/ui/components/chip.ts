/**
 * @module ui/components/chip
 * Compact status, category and provenance chips. Always carry explicit text
 * so colour is never the sole indicator.
 */
import { SOURCE_LABEL, type IconName } from '../constants';
import { el } from '../dom';
import type { ContentSource, Tone } from '../types';
import { renderIcon } from './icon';

/** Renders a chip with explicit text and optional tone/icon. */
export function renderChip(
  label: string,
  tone: Tone = 'neutral',
  icon?: IconName,
): HTMLSpanElement {
  const cls = tone === 'neutral' ? 'chip' : `chip chip--${tone}`;
  return el('span', { class: cls }, icon ? renderIcon(icon, 'sm') : null, label);
}

/** Renders a provenance chip indicating whether Gemini or the fallback produced text. */
export function renderSourceChip(source: ContentSource): HTMLSpanElement {
  return renderChip(SOURCE_LABEL[source], source === 'ai' ? 'primary' : 'partial');
}
