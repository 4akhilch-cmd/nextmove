/**
 * @module ui/shell
 * Top-level WCAG 2.2 AA application shell ("The Sketchbook"): skip link,
 * single `<h1>` editorial brand header with AI label-maker badge and theme
 * toggle, stepper navigation landmark, `<main>`, footer with JSON export/import,
 * and polite toast live region.
 */
import { NEXT_THEME, THEME_LABEL } from './constants';
import { el } from './dom';
import { renderButton } from './components/button';
import { renderStatusPill } from './components/status-pill';
import { renderStepper } from './components/stepper';
import { renderToastRegion } from './components/toast';
import type { ShellVM } from './types';

/** Renders the Sketchbook `<h1>` brand mark (`↗ NextMove`) linking back to Start. */
function renderBrand(): HTMLHeadingElement {
  return el(
    'h1',
    { class: 'brand-title' },
    el(
      'a',
      { href: '#main', class: 'brand', 'data-action': 'navigate', 'data-step': 'landing' },
      el('span', { class: 'brand-mark', 'aria-hidden': 'true' }, '↗'),
      el('span', undefined, 'Next', el('span', { class: 'brand-word-hand' }, 'Move')),
      el('span', { class: 'brand-tag' }, 'Career OS'),
    ),
  );
}

/** Renders the sticky top header with brand `<h1>`, AI status tag and theme toggle. */
function renderHeader(vm: ShellVM): HTMLElement {
  const nextLabel = THEME_LABEL[NEXT_THEME[vm.theme]];
  const themeBtn = renderButton({
    label: THEME_LABEL[vm.theme],
    ariaLabel: `${THEME_LABEL[vm.theme]}. Switch to ${nextLabel}`,
    icon: 'theme',
    size: 'sm',
    action: 'cycle-theme',
  });
  return el(
    'header',
    { class: 'app-header' },
    el(
      'div',
      { class: 'app-header-inner' },
      renderBrand(),
      el('div', { class: 'header-controls' }, renderStatusPill(vm.ai), themeBtn),
    ),
  );
}

/** Renders the application footer with local-state export/import controls. */
function renderFooter(): HTMLElement {
  const actions = el(
    'div',
    { class: 'cluster' },
    renderButton({
      label: 'Export JSON',
      size: 'sm',
      icon: 'download',
      action: 'export-state',
    }),
    renderButton({
      label: 'Import JSON',
      size: 'sm',
      icon: 'upload',
      action: 'import-state',
    }),
  );
  return el(
    'footer',
    { class: 'app-footer' },
    el(
      'div',
      { class: 'app-footer-inner' },
      el('p', { class: 'mono' }, 'Rules decide · Gemini explains · Saved locally in your browser'),
      actions,
    ),
  );
}

/**
 * Renders the full NextMove page shell wrapping the active screen `<section>`.
 * Guarantees landmarks (banner, navigation, main, contentinfo) and a single `<h1>`.
 */
export function renderShell(vm: ShellVM, screenNode: HTMLElement): HTMLDivElement {
  const bodyClass = vm.current === 'landing' ? 'app-body app-body--landing' : 'app-body';
  return el(
    'div',
    { class: 'app-shell' },
    el('a', { class: 'skip-link', href: '#main' }, 'Skip to main content'),
    renderHeader(vm),
    el(
      'div',
      { class: bodyClass },
      renderStepper(vm.steps),
      el('main', { id: 'main', class: 'app-main', tabindex: '-1' }, screenNode),
    ),
    renderFooter(),
    renderToastRegion(vm.toast),
  );
}
