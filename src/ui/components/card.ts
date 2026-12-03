/**
 * @module ui/components/card
 * Surface container component for structured content blocks.
 */
import { el, type DomAttrs, type DomChild } from '../dom';

/** Options for rendering a card surface. */
export interface CardOptions {
  readonly tag?: 'article' | 'div' | 'section';
  readonly variant?: 'default' | 'sunken' | 'selected';
  readonly className?: string;
  readonly attrs?: DomAttrs;
  readonly children: readonly DomChild[];
}

/** Renders a styled card container. */
export function renderCard(opts: CardOptions): HTMLElement {
  const classes = ['card'];
  if (opts.variant && opts.variant !== 'default') classes.push(`card--${opts.variant}`);
  if (opts.className) classes.push(opts.className);
  return el(opts.tag ?? 'article', { ...opts.attrs, class: classes.join(' ') }, ...opts.children);
}
