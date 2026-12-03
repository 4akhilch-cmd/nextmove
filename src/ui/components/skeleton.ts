/**
 * @module ui/components/skeleton
 * Accessible loading skeletons with `aria-busy="true"` and polite status text.
 */
import { el, srOnly } from '../dom';

/** Renders one decorative shimmering card placeholder. */
function renderSkeletonCard(): HTMLDivElement {
  return el(
    'div',
    { class: 'skeleton-card', 'aria-hidden': 'true' },
    el('div', { class: 'skeleton skeleton--heading' }),
    el('div', { class: 'skeleton skeleton--line' }),
    el('div', { class: 'skeleton skeleton--line skeleton--short' }),
  );
}

/**
 * Renders a loading skeleton region (`aria-busy="true"`) with a screen-reader
 * label so assistive technology announces what is loading.
 */
export function renderSkeleton(
  label: string,
  variant: 'lines' | 'cards' = 'lines',
  count = 2,
): HTMLDivElement {
  const blocks: HTMLElement[] = [];
  if (variant === 'cards') {
    for (let i = 0; i < count; i += 1) blocks.push(renderSkeletonCard());
  } else {
    blocks.push(
      el('div', { class: 'skeleton skeleton--line', 'aria-hidden': 'true' }),
      el('div', { class: 'skeleton skeleton--line skeleton--short', 'aria-hidden': 'true' }),
    );
  }
  return el(
    'div',
    { class: 'skeleton-group', 'aria-busy': 'true', role: 'status', 'aria-live': 'polite' },
    srOnly(label),
    ...blocks,
  );
}
