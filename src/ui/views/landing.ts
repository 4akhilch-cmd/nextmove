/**
 * @module ui/views/landing
 * Screen 0: Landing ("The Sketchbook"). Faithfully ports `hero-reference.html`
 * using safe `el`/`svgEl` DOM builders: editorial title proof-edit, background
 * margin scribbles, graph-driven pencil fog with hover + keyboard-focus
 * highlighter, double-stroked red-pen route with self-drawing circles, opening
 * light beam into the taped CTA card, torn-edge ticker, 3-move overview,
 * honesty strip, and the "Just finished Class 10?" static stream guide.
 */
import { el, svgEl } from '../dom';
import { renderButton, renderExternalLink } from '../components/button';
import { renderCard } from '../components/card';
import { renderChip } from '../components/chip';
import { renderIcon } from '../components/icon';
import { renderFolio, renderTape } from '../components/sketch';
import type { LandingVM, StreamExplainerVM } from '../types';
import { buildHeroCanvas, buildHeroGraphData, type HeroGraphData } from './hero-canvas';

const MARGIN_SCRIBBLES: readonly { readonly text: string; readonly slot: number }[] = [
  { text: 'IIT??', slot: 1 },
  { text: 'relax man.', slot: 2 },
  { text: 'NEET?', slot: 3 },
  { text: 'abroad??', slot: 4 },
  { text: 'what will relatives say', slot: 5 },
  { text: "Sharma ji's son → MPC", slot: 6 },
  { text: 'engg or medicine??', slot: 7 },
  { text: 'is arts a real career?', slot: 8 },
];

/** Renders the decorative faint background notebook scribbles (`aria-hidden`). */
function renderMarginScribbles(): HTMLDivElement {
  return el(
    'div',
    { class: 'hero-scribbles', 'aria-hidden': 'true' },
    ...MARGIN_SCRIBBLES.map((item) =>
      el('span', { class: `hero-scribble hero-scribble--${String(item.slot)}` }, item.text),
    ),
  );
}

/** Renders the animated double red-pen strike SVG crossing out "1,000". */
function renderStrikeSvg(): SVGSVGElement {
  return svgEl(
    'svg',
    {
      class: 'hero-strike-svg',
      viewBox: '0 0 100 60',
      preserveAspectRatio: 'none',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    svgEl('path', {
      class: 'hero-strike-path',
      d: 'M2,40 C30,30 60,26 98,18',
      fill: 'none',
      'stroke-width': 3.2,
      'stroke-linecap': 'round',
      'vector-effect': 'non-scaling-stroke',
      pathLength: 100,
    }),
    svgEl('path', {
      class: 'hero-strike-path hero-strike-path--s2',
      d: 'M4,47 C34,38 66,33 96,26',
      fill: 'none',
      'stroke-width': 2.2,
      'stroke-linecap': 'round',
      'vector-effect': 'non-scaling-stroke',
      pathLength: 100,
    }),
  );
}

/** Renders the editorial proof-edited hero headline with tick, double-strike and caret. */
function renderHeroTitle(): HTMLDivElement {
  const tick = svgEl(
    'svg',
    { class: 'hero-tick', viewBox: '0 0 40 40', 'aria-hidden': 'true', focusable: 'false' },
    svgEl('path', {
      class: 'hero-tick-path',
      d: 'M4,22 L15,33 L37,5',
      fill: 'none',
      'stroke-width': 5,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      pathLength: 100,
    }),
  );
  const numSpan = el(
    'span',
    { class: 'hero-num' },
    el('sup', { class: 'hero-fn', 'aria-hidden': 'true' }, '1'),
    el('del', { class: 'hero-del' }, '1,000'),
    renderStrikeSvg(),
    el('ins', { class: 'hero-fix' }, el('span', { 'aria-hidden': 'true' }, '‸ '), 'your one'),
  );
  return el(
    'div',
    { class: 'hero-title-block' },
    el('div', { class: 'hero-dateline' }, renderFolio('01', 'The fork after Class 10', '10')),
    el('p', { class: 'mono hero-eyebrow' }, 'The Career OS for Indian students'),
    el(
      'h2',
      { id: 'step-heading-landing', class: 'hero-headline', tabindex: '-1' },
      el('span', { class: 'hero-l1' }, 'Class 10 is done.', tick),
      el('span', { class: 'hero-l2' }, 'Now, ', numSpan, ' roads.'),
    ),
    el('p', { class: 'hero-note hand', 'aria-hidden': 'true' }, 'stet the rest.'),
  );
}

/** Renders the taped CTA card positioned at the end of the red-pen route. */
function renderCtaCard(vm: LandingVM): HTMLElement {
  const startBtn = renderButton({
    label: 'Start with my profile',
    variant: 'primary',
    trailingIcon: 'arrow-right',
    action: 'start-fresh',
  });
  const demoBtn = renderButton({
    label: 'Try the demo student',
    variant: 'ghost',
    action: 'try-demo',
  });
  demoBtn.classList.add('hero-demo-link');
  return el(
    'aside',
    { class: 'hero-dest', 'aria-label': 'Start your NextMove plan' },
    ...renderTape('corners'),
    el('p', { class: 'mono hero-dest-eyebrow' }, '↳ Confusion is normal'),
    el('h3', { class: 'hero-dest-title' }, 'Pick your next move.'),
    el('p', { class: 'hand hero-dest-sub' }, 'not your whole life.'),
    el('p', { class: 'hero-dest-body' }, vm.lead),
    el('div', { class: 'hero-dest-row' }, startBtn, demoBtn),
    el('p', { class: 'mono hero-dest-demo' }, `Demo: ${vm.demo.name} · zero typing, offline ready`),
  );
}

/** Renders the torn-edge dark route ticker driven by the journey graph. */
function renderTicker(paths: HeroGraphData['tickerPaths']): HTMLDivElement {
  const buildSpans = (): HTMLSpanElement[] =>
    paths.map((item) =>
      el(
        'span',
        { class: 'hero-ticker-item' },
        `${item.stream} → ${item.route} → `,
        el('em', undefined, item.career),
      ),
    );
  return el(
    'div',
    { class: 'hero-ticker mono', 'aria-label': 'Sample career pathways from Class 10' },
    el(
      'div',
      { class: 'hero-ticker-viewport' },
      el('div', { class: 'hero-ticker-track' }, ...buildSpans(), ...buildSpans()),
    ),
  );
}

/** Renders the 3-step editorial move summary cards below the hero. */
function renderMoves(moves: LandingVM['moves']): HTMLDivElement {
  const cards = moves.map((move, index) =>
    renderCard({
      taped: 'top',
      tilt: index === 0 ? 'left' : index === 2 ? 'right' : undefined,
      className: 'move-card',
      children: [
        el('span', { class: 'move-num mono' }, `§ 0${String(index + 1)}`),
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

/** Renders the interactive notebook stage with captions, footnote and taped CTA card. */
function renderHeroStage(data: HeroGraphData, vm: LandingVM): HTMLDivElement {
  const ctaCard = renderCtaCard(vm);
  const { svg, lensBar } = buildHeroCanvas(data, ctaCard);
  const optionCount = String(data.fogWords.length);
  const stage = el(
    'div',
    { class: 'hero-stage' },
    svg,
    el(
      'div',
      { class: 'hero-cap hero-cap--a mono' },
      el('span', { class: 'hero-cap-k' }, String(data.streamCount)),
      'streams open after class 10',
    ),
    el(
      'div',
      { class: 'hero-cap hero-cap--b mono' },
      el('span', { class: 'hero-cap-k' }, optionCount),
      'options on this page — hover or focus to highlight',
    ),
    el(
      'p',
      { class: 'hero-foot mono' },
      el('strong', { class: 'hero-foot-num' }, '1 '),
      `A rough count. We stopped writing at ${optionCount}. The point stands.`,
    ),
    ctaCard,
  );
  return el(
    'div',
    { class: 'sketch-hero' },
    renderMarginScribbles(),
    renderHeroTitle(),
    stage,
    lensBar,
    renderTicker(data.tickerPaths),
  );
}

/** Renders Screen 0 (Landing) in The Sketchbook editorial design system. */
export function renderLanding(vm: LandingVM): HTMLElement {
  const data = buildHeroGraphData();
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
    renderHeroStage(data, vm),
    renderMoves(vm.moves),
    honesty,
    renderExplainer(vm.explainer),
  );
}
