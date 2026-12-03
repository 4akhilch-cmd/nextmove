/**
 * @module ui/components/card
 * Taped paper sheet surface container ("The Sketchbook").
 */
import { el, type DomAttrs, type DomChild } from '../dom';
import { renderTape } from './sketch';

/** Options for rendering a taped sketchbook sheet card. */
export interface CardOptions {
  readonly tag?: 'article' | 'div' | 'section';
  readonly variant?: 'default' | 'sunken' | 'selected';
  readonly taped?: boolean | 'top';
  readonly tilt?: 'left' | 'right';
  readonly className?: string;
  readonly attrs?: DomAttrs;
  readonly children: readonly DomChild[];
}

/** Renders a styled sketchbook card container with optional masking tape strips. */
export function renderCard(opts: CardOptions): HTMLElement {
  const classes = ['card'];
  if (opts.variant && opts.variant !== 'default') classes.push(`card--${opts.variant}`);
  if (opts.tilt) classes.push(`card--tilt-${opts.tilt}`);
  if (opts.className) classes.push(opts.className);
  const tapeNodes = opts.taped ? renderTape(opts.taped === 'top' ? 'top' : 'corners') : [];
  return el(
    opts.tag ?? 'article',
    { ...opts.attrs, class: classes.join(' ') },
    ...tapeNodes,
    ...opts.children,
  );
}
