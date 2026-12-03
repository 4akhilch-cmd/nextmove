/**
 * @module ui/views/landing
 * Screen 0: Landing. Pitch, "Try the demo student" and "Start" CTAs, three-move
 * overview, anti-chatbot/portal/CV honesty line, and "Just finished Class 10?" panel.
 */
import { el } from '../dom';
import { renderButton, renderExternalLink } from '../components/button';
import { renderCard } from '../components/card';
import { renderChip } from '../components/chip';
import { renderIcon } from '../components/icon';
import type { LandingVM, StreamExplainerVM } from '../types';

/** Renders the Riya demo student preview card inside the landing hero. */
function renderDemoCard(demo: LandingVM['demo']): HTMLElement {
  return el(
    'aside',
    { class: 'demo-card', 'aria-label': 'Demo student profile preview' },
    el(
      'div',
      { class: 'cluster' },
      renderChip('Demo student', 'accent', 'path'),
      el('span', { class: 'notation muted' }, 'Zero typing · Offline ready'),
    ),
    el('h3', undefined, demo.name),
    el('p', { class: 'muted' }, demo.summary),
    el('blockquote', { class: 'demo-quote' }, `“${demo.quote}”`),
  );
}

/** Renders the hero card with the 8x8 subtle board motif and primary CTAs. */
function renderHero(vm: LandingVM): HTMLDivElement {
  const actions = el(
    'div',
    { class: 'cluster' },
    renderButton({
      label: 'Try the demo student',
      variant: 'accent',
      icon: 'path',
      action: 'try-demo',
    }),
    renderButton({
      label: 'Start with my profile',
      variant: 'primary',
      trailingIcon: 'arrow-right',
      action: 'start-fresh',
    }),
  );
  const copy = el(
    'div',
    { class: 'hero-copy' },
    el('p', { class: 'step-eyebrow' }, 'Move 01 / 07 · The Opening'),
    el('h2', { id: 'step-heading-landing', class: 'hero-title', tabindex: '-1' }, vm.pitch),
    el('p', { class: 'hero-lead' }, vm.lead),
    actions,
  );
  return el('div', { class: 'hero' }, copy, renderDemoCard(vm.demo));
}

/** Renders the three-move overview cards. */
function renderMoves(moves: LandingVM['moves']): HTMLDivElement {
  const cards = moves.map((move, index) =>
    renderCard({
      className: 'move-card',
      children: [
        el('span', { class: 'move-num' }, `0${String(index + 1)}`),
        el('h3', undefined, move.title),
        el('p', { class: 'muted' }, move.body),
      ],
    }),
  );
  return el('div', { class: 'moves-grid' }, ...cards);
}

/** Renders the "Just finished Class 10?" static stream-explainer disclosure. */
function renderExplainer(explainer: StreamExplainerVM): HTMLDetailsElement {
  const streams = explainer.streams.map((s) =>
    el(
      'div',
      { class: 'stream-card' },
      el('h4', undefined, s.name),
      el('p', { class: 'muted' }, s.summary),
    ),
  );
  const sources = explainer.sources.map((link) =>
    el('li', undefined, renderExternalLink(link.label, link.href)),
  );
  return el(
    'details',
    { class: 'explainer-disclosure' },
    el(
      'summary',
      { class: 'explainer-summary' },
      el('span', undefined, explainer.title),
      renderChip('Read guide', 'neutral', 'info'),
    ),
    el(
      'div',
      { class: 'explainer-body' },
      el('p', undefined, explainer.intro),
      el('div', { class: 'explainer-streams' }, ...streams),
      el('ul', { class: 'cluster' }, ...sources),
    ),
  );
}

/** Renders Screen 0 (Landing) as a `<section>` with its own focusable `<h2>`. */
export function renderLanding(vm: LandingVM): HTMLElement {
  const honesty = el(
    'div',
    { class: 'honesty-bar' },
    renderIcon('info', 'sm'),
    el('p', undefined, vm.honesty),
  );
  return el(
    'section',
    {
      class: 'step-section',
      'aria-labelledby': 'step-heading-landing',
      'data-step-section': 'landing',
    },
    renderHero(vm),
    renderMoves(vm.moves),
    honesty,
    renderExplainer(vm.explainer),
  );
}
