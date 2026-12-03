/**
 * @module ui/components/states
 * Plain-language empty and error state boxes with clear recovery actions.
 */
import { el } from '../dom';
import { renderButton, type ButtonOptions } from './button';
import { renderIcon } from './icon';

/** Options for an empty or error state panel. */
export interface StateBoxOptions {
  readonly title: string;
  readonly message: string;
  readonly action?: ButtonOptions;
  readonly secondaryAction?: ButtonOptions;
}

/** Renders an empty state box with dashed border and optional recovery button. */
export function renderEmptyState(opts: StateBoxOptions): HTMLDivElement {
  const actions =
    opts.action || opts.secondaryAction
      ? el(
          'div',
          { class: 'cluster' },
          opts.action ? renderButton(opts.action) : null,
          opts.secondaryAction ? renderButton(opts.secondaryAction) : null,
        )
      : null;
  return el(
    'div',
    { class: 'state-box state-box--empty', role: 'status' },
    el('p', { class: 'state-box-head' }, renderIcon('info', 'sm'), opts.title),
    el('p', { class: 'muted' }, opts.message),
    actions,
  );
}

/** Renders an error state box (`role="alert"`) with plain-language message and recovery path. */
export function renderErrorState(opts: StateBoxOptions): HTMLDivElement {
  const actions =
    opts.action || opts.secondaryAction
      ? el(
          'div',
          { class: 'cluster' },
          opts.action ? renderButton(opts.action) : null,
          opts.secondaryAction ? renderButton(opts.secondaryAction) : null,
        )
      : null;
  return el(
    'div',
    { class: 'state-box state-box--error', role: 'alert' },
    el('p', { class: 'state-box-head' }, renderIcon('alert', 'sm'), opts.title),
    el('p', undefined, opts.message),
    actions,
  );
}
