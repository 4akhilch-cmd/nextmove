/**
 * @module ui/components/button
 * Accessible buttons and link-buttons meeting the 44 px minimum target size.
 * External links automatically add `rel="noopener noreferrer"` and a screen-reader tab hint.
 */
import { UI_CONFIG, type IconName } from '../constants';
import { el, srOnly, type DomAttrs } from '../dom';
import { renderIcon } from './icon';

/** Visual emphasis for a button or link-button. */
export type ButtonVariant = 'default' | 'primary' | 'accent' | 'ghost';

/** Options for rendering a `<button>`. */
export interface ButtonOptions {
  readonly label: string;
  readonly variant?: ButtonVariant;
  readonly type?: 'button' | 'submit' | 'reset';
  readonly action?: string;
  readonly icon?: IconName;
  readonly trailingIcon?: IconName;
  readonly size?: 'md' | 'sm';
  readonly disabled?: boolean;
  readonly ariaLabel?: string;
  readonly pressed?: boolean;
  readonly data?: Readonly<Record<string, string>>;
}

/** Options for rendering an `<a>` styled as a button. */
export interface LinkButtonOptions {
  readonly label: string;
  readonly href: string;
  readonly variant?: ButtonVariant;
  readonly icon?: IconName;
  readonly external?: boolean;
  readonly size?: 'md' | 'sm';
}

/** Builds the button class list from variant and size. */
function buttonClass(variant: ButtonVariant = 'default', size: 'md' | 'sm' = 'md'): string {
  const parts = ['btn'];
  if (variant !== 'default') parts.push(`btn--${variant}`);
  if (size === 'sm') parts.push('btn--sm');
  return parts.join(' ');
}

/** Renders an accessible `<button>` element. */
export function renderButton(opts: ButtonOptions): HTMLButtonElement {
  const attrs: Record<string, string | boolean | undefined> = {
    type: opts.type ?? 'button',
    class: buttonClass(opts.variant, opts.size),
    'data-action': opts.action,
    disabled: opts.disabled,
    'aria-label': opts.ariaLabel,
    'aria-pressed': opts.pressed !== undefined ? String(opts.pressed) : undefined,
  };
  if (opts.data) {
    for (const [k, v] of Object.entries(opts.data)) {
      const kebab = k.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`);
      attrs[`data-${kebab}`] = v;
    }
  }
  return el(
    'button',
    attrs as DomAttrs,
    opts.icon ? renderIcon(opts.icon, opts.size === 'sm' ? 'sm' : 'md') : null,
    opts.label,
    opts.trailingIcon ? renderIcon(opts.trailingIcon, opts.size === 'sm' ? 'sm' : 'md') : null,
  );
}

/** Renders an accessible `<a>` styled as a button. */
export function renderLinkButton(opts: LinkButtonOptions): HTMLAnchorElement {
  const external = opts.external ?? false;
  return el(
    'a',
    {
      href: opts.href,
      class: buttonClass(opts.variant, opts.size),
      target: external ? '_blank' : undefined,
      rel: external ? 'noopener noreferrer' : undefined,
    },
    opts.icon ? renderIcon(opts.icon, opts.size === 'sm' ? 'sm' : 'md') : null,
    opts.label,
    external ? srOnly(UI_CONFIG.externalTabHint) : null,
    external ? renderIcon('external', 'sm') : null,
  );
}

/** Renders an inline external text link with accessible new-tab notice. */
export function renderExternalLink(label: string, href: string): HTMLAnchorElement {
  return el(
    'a',
    { href, target: '_blank', rel: 'noopener noreferrer', class: 'cluster' },
    label,
    srOnly(UI_CONFIG.externalTabHint),
    renderIcon('external', 'sm'),
  );
}
