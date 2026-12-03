/**
 * @module ui/views/hero-canvas
 * Interactive Sketchbook hero SVG driven by `buildJourneyGraph()` from
 * `src/core/journey.ts`. Renders the printed School/Boards -> Class 10 timeline,
 * 4-depth blurred pencil fog with pointermove + keyboard-focus highlighter lens,
 * blue-ink fits, double-stroked red-pen route with self-drawing hand circles,
 * and the opening golden light beam into the taped CTA card.
 * Zero inline styles (`style-src 'self'` safe); respects `prefers-reduced-motion`.
 */
import { buildJourneyGraph } from '../../core/journey';
import { STREAMS } from '../../data/curated';
import { el, svgEl } from '../dom';
import { buildHandCirclePath } from '../components/sketch';

interface Point {
  readonly x: number;
  readonly y: number;
}

interface FogWordHandle {
  readonly g: SVGGElement;
  readonly hl: SVGRectElement;
  readonly x: number;
  readonly y: number;
  readonly depth: number;
}

/** Keyboard-accessible focus zone for highlighting one region of the pencil fog. */
export interface FogFocusZone {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly y: number;
}

/** Graph-derived data rendered by the Sketchbook hero stage and ticker. */
export interface HeroGraphData {
  readonly streamCount: number;
  readonly fogWords: readonly string[];
  readonly route: readonly {
    readonly x: number;
    readonly y: number;
    readonly label: string;
    readonly tag: string;
  }[];
  readonly fits: readonly {
    readonly x: number;
    readonly y: number;
    readonly label: string;
    readonly fit: number;
  }[];
  readonly tickerPaths: readonly {
    readonly stream: string;
    readonly route: string;
    readonly career: string;
  }[];
}

const ORIGIN: Point = { x: 180, y: 235 };
const ROUTE_END: Point = { x: 1000, y: 235 };
const STAGE_HEIGHT = 470;
const BLUR_FILTERS = ['url(#sk-s3)', 'url(#sk-s2)', 'url(#sk-s1)', 'none'] as const;
const DEPTH_OPACITY = ['0.38', '0.54', '0.72', '0.9'] as const;
const DEPTH_SIZES = [23, 19, 16, 15] as const;

const HERO_ROUTE = [
  { x: 380, y: 140, label: 'MPC', tag: '01 · STREAM' },
  { x: 600, y: 104, label: 'B.Tech CSE', tag: '02 · DEGREE' },
  { x: 820, y: 196, label: 'Backend dev', tag: '03 · ROLE · 47% READY' },
] as const;

const HERO_FITS = [
  { x: 430, y: 300, label: 'MEC', fit: 68 },
  { x: 520, y: 380, label: 'Design', fit: 61 },
  { x: 460, y: 226, label: 'Polytechnic', fit: 57 },
] as const;

/** Keyboard-focusable fog regions matching the pencil cloud layout. */
export const HERO_FOG_ZONES: readonly FogFocusZone[] = [
  { id: 'streams', label: 'Streams', x: 340, y: 175 },
  { id: 'exams', label: 'Exams & diplomas', x: 480, y: 315 },
  { id: 'degrees', label: 'Degrees & skills', x: 640, y: 235 },
  { id: 'careers', label: 'Career paths', x: 830, y: 290 },
] as const;

/** Deterministic PRNG matching hero-reference.html so fog layout never flickers. */
function makeRng(initialSeed: number): () => number {
  let seed = initialSeed;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** Shortens a long graph label cleanly for handwritten pencil notes. */
function compactLabel(raw: string): string {
  const withoutParens = raw.replace(/\s*\([^)]*\)/g, '').trim();
  const primary = withoutParens.split('/')[0]?.trim() ?? withoutParens;
  return primary.length > 22 ? `${primary.slice(0, 20).trim()}…` : primary;
}

/** Collects unique compact pencil-fog words from the journey graph and stream exams. */
function collectFogWords(): string[] {
  const graph = buildJourneyGraph({
    stage: 'class10',
    streams: STREAMS,
    chosenStreamId: 'inter-mpc',
    targetRole: 'backend',
  });
  const seen = new Set<string>();
  const words: string[] = [];
  const push = (text: string): void => {
    const clean = compactLabel(text);
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) return;
    seen.add(key);
    words.push(clean);
  };
  for (const node of graph.nodes) {
    if (node.depth >= 1 && node.depth <= 3) push(node.label);
  }
  for (const stream of STREAMS) {
    for (const exam of stream.entranceExams) push(exam);
  }
  return words;
}

/** Extracts fog words, chosen route, blue fits and ticker entries from `buildJourneyGraph()`. */
export function buildHeroGraphData(): HeroGraphData {
  const tickerPaths = STREAMS.slice(0, 8).map((s) => {
    const firstRoute = s.routes[0];
    const firstCareer = firstRoute?.careers[0];
    return {
      stream: compactLabel(s.name),
      route: compactLabel(firstRoute?.title ?? s.name),
      career: compactLabel(firstCareer?.title ?? s.name),
    };
  });
  return {
    streamCount: STREAMS.length,
    fogWords: collectFogWords(),
    route: HERO_ROUTE,
    fits: HERO_FITS,
    tickerPaths,
  };
}

/** Builds a slightly wobbly cubic Bezier path through points. */
function wobblePath(pts: readonly Point[], jitter: number, rnd: () => number): string {
  const first = pts[0];
  if (!first) return '';
  let d = `M${first.x.toFixed(1)},${first.y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    if (!a || !b) continue;
    const mx = (a.x + b.x) / 2 + (rnd() - 0.5) * jitter;
    const ay = a.y + (rnd() - 0.5) * jitter;
    const by = b.y + (rnd() - 0.5) * jitter;
    d += ` C${mx.toFixed(1)},${ay.toFixed(1)} ${mx.toFixed(1)},${by.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;
  }
  return d;
}

/** Builds SVG `<defs>` blur filters for the 4 pencil depths and opening light beam. */
function buildSvgDefs(): SVGDefsElement {
  const defs = svgEl('defs');
  [0.5, 1.1, 2].forEach((std, idx) => {
    const f = svgEl(
      'filter',
      { id: `sk-s${String(idx + 1)}`, x: '-30%', y: '-30%', width: '160%', height: '160%' },
      svgEl('feGaussianBlur', { stdDeviation: std }),
    );
    defs.append(f);
  });
  defs.append(
    svgEl(
      'filter',
      { id: 'sk-beam-glow', x: '-50%', y: '-50%', width: '200%', height: '200%' },
      svgEl('feGaussianBlur', { stdDeviation: 6 }),
    ),
  );
  return defs;
}

/** Finds an open `(x, y)` coordinate inside the fog cloud that clears route/fit nodes. */
function pickFogCoords(busy: readonly Point[], rnd: () => number): Point {
  let x = 320;
  let y = ORIGIN.y;
  for (let tries = 0; tries < 30; tries += 1) {
    x = 250 + Math.pow(rnd(), 0.8) * 700;
    const spread = 50 + (x - 220) * 0.42;
    y = ORIGIN.y + (rnd() - 0.5) * 2 * spread;
    const clear =
      y >= 18 &&
      y <= STAGE_HEIGHT - 14 &&
      !busy.some((b) => Math.abs(b.x - x) < 95 && Math.abs(b.y - y) < 28);
    if (clear) break;
  }
  return { x, y };
}

/** Creates the optional pencil strike-through path across a crossed-out fog word. */
function makeFogStrike(x: number, y: number, wordLen: number, size: number): SVGPathElement {
  const len = wordLen * size * 0.48;
  const d = `M${(x - 3).toFixed(1)},${y.toFixed(1)}C${(x + len * 0.3).toFixed(1)},${(y - 3).toFixed(1)} ${(x + len * 0.6).toFixed(1)},${(y + 3).toFixed(1)} ${(x + len + 4).toFixed(1)},${(y - 1).toFixed(1)}`;
  return svgEl('path', { class: 'hero-fog-strike', d, fill: 'none' });
}

/** Builds the rotated, blurred `<g>` containing highlighter rect, word and optional strike. */
function buildFogWordGroup(
  word: string,
  pt: Point,
  size: number,
  depth: number,
  rnd: () => number,
): { readonly g: SVGGElement; readonly hl: SVGRectElement } {
  const rot = ((rnd() - 0.5) * 14).toFixed(1);
  const hl = svgEl('rect', {
    class: 'hero-fog-hl',
    x: (pt.x - 4).toFixed(1),
    y: (pt.y - size * 0.58).toFixed(1),
    width: (word.length * size * 0.5 + 10).toFixed(1),
    height: (size * 0.96).toFixed(1),
    opacity: '0',
    rx: '2',
  });
  const textNode = svgEl(
    'text',
    { class: 'hero-fog-word', x: pt.x.toFixed(1), y: (pt.y + 5).toFixed(1), 'font-size': size },
    word,
  );
  const g = svgEl(
    'g',
    {
      transform: `rotate(${rot} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`,
      filter: BLUR_FILTERS[depth] ?? 'none',
      opacity: DEPTH_OPACITY[depth] ?? '0.7',
    },
    hl,
    textNode,
    rnd() < 0.22 ? makeFogStrike(pt.x, pt.y, word.length, size) : null,
  );
  return { g, hl };
}

/** Places one pencil fog word avoiding the red-pen route and blue-ink fits. */
function placeFogWord(
  word: string,
  busy: readonly Point[],
  rnd: () => number,
  linesGroup: SVGGElement,
  messGroup: SVGGElement,
): FogWordHandle {
  const pt = pickFogCoords(busy, rnd);
  const far = pt.x > 800;
  const depth = far ? Math.min(Math.floor(rnd() * 4), 1) : Math.floor(rnd() * 4);
  const size = DEPTH_SIZES[depth] ?? 16;
  if (rnd() < 0.42) {
    linesGroup.append(
      svgEl('path', {
        class: far ? 'hero-fog-line hero-fog-line--far' : 'hero-fog-line',
        d: wobblePath([ORIGIN, { x: pt.x - 4, y: pt.y }], 18, rnd),
        fill: 'none',
      }),
    );
  }
  const { g, hl } = buildFogWordGroup(word, pt, size, depth, rnd);
  messGroup.append(g);
  return { g, hl, x: pt.x, y: pt.y, depth };
}

/** Appends blue-ink ticks on strong alternate stream fits. */
function appendBlueFits(svg: SVGSVGElement, fits: HeroGraphData['fits']): void {
  const group = svgEl('g', { 'aria-hidden': 'true' });
  for (const item of fits) {
    const w = item.label.length * 9;
    group.append(
      svgEl('text', { class: 'hero-fit-label', x: item.x, y: item.y + 6 }, item.label),
      svgEl('path', {
        class: 'hero-fit-tick',
        d: `M${String(item.x + w + 10)},${String(item.y)}l6,7l12,-16`,
        fill: 'none',
      }),
      svgEl(
        'text',
        { class: 'hero-fit-pct', x: item.x + w + 34, y: item.y + 6 },
        `${String(item.fit)}% fit`,
      ),
    );
  }
  svg.append(group);
}

/** Appends printed start timeline (`School -> Boards -> CLASS 10 — DONE ✓`). */
function appendPrintedStart(svg: SVGSVGElement): void {
  const g = svgEl('g', { 'aria-hidden': 'true' });
  const stops: readonly [number, string, number][] = [
    [104, 'SCHOOL', -13],
    [142, 'BOARDS', 24],
  ];
  g.append(
    svgEl('path', { class: 'hero-start-line', d: `M84,${String(ORIGIN.y)}H${String(ORIGIN.x)}` }),
    ...stops.flatMap(([x, label, dy]) => [
      svgEl('rect', {
        class: 'hero-start-box',
        x: x - 4.5,
        y: ORIGIN.y - 4.5,
        width: 9,
        height: 9,
      }),
      svgEl(
        'text',
        { class: 'hero-start-lbl', x, y: ORIGIN.y + dy, 'text-anchor': 'middle' },
        label,
      ),
    ]),
    svgEl('circle', { class: 'hero-origin-dot', cx: ORIGIN.x, cy: ORIGIN.y, r: 9 }),
    svgEl('circle', { class: 'hero-origin-ring', cx: ORIGIN.x, cy: ORIGIN.y, r: 15, fill: 'none' }),
    svgEl('rect', {
      class: 'hero-tag-rect',
      x: ORIGIN.x - 66,
      y: ORIGIN.y + 32,
      width: 132,
      height: 21,
    }),
    svgEl(
      'text',
      { class: 'hero-tag-mono', x: ORIGIN.x, y: ORIGIN.y + 46, 'text-anchor': 'middle' },
      'CLASS 10 — DONE ✓',
    ),
  );
  svg.append(g);
}

/** Appends one circled label-maker stop along the red-pen route. */
function appendRouteStop(
  parent: SVGGElement,
  node: HeroGraphData['route'][number],
  idx: number,
): void {
  const lw = node.label.length * 10.3 + 22;
  const loopD = buildHandCirclePath(node.x, node.y - 33, lw / 2 + 16, 24, 21 + idx * 13);
  parent.append(
    svgEl('rect', {
      class: 'hero-tag-rect',
      x: node.x - lw / 2,
      y: node.y - 46,
      width: lw,
      height: 26,
    }),
    svgEl(
      'text',
      { class: 'hero-tag-text', x: node.x, y: node.y - 28, 'text-anchor': 'middle' },
      node.label,
    ),
    svgEl('path', {
      class: `hero-circle hero-circle--${String(idx)}`,
      d: loopD,
      fill: 'none',
      pathLength: 100,
    }),
    svgEl('circle', { class: 'hero-route-dot', cx: node.x, cy: node.y, r: 5 }),
    svgEl(
      'text',
      { class: 'hero-route-tag', x: node.x, y: node.y + 24, 'text-anchor': 'middle' },
      node.tag,
    ),
  );
}

/** Appends the red ballpoint route, arrow, label-maker stops and self-drawing hand circles. */
function appendRedRoute(svg: SVGSVGElement, route: HeroGraphData['route']): string {
  const pts: Point[] = [ORIGIN, ...route, ROUTE_END];
  const d1 = wobblePath(pts, 10, makeRng(99));
  const d2 = wobblePath(pts, 14, makeRng(101));
  const g = svgEl('g', { 'aria-hidden': 'true' });
  g.append(
    svgEl('path', { class: 'hero-route-echo', d: d2, fill: 'none' }),
    svgEl('path', { class: 'hero-route-main', d: d1, fill: 'none', pathLength: 100 }),
    svgEl('path', {
      class: 'hero-route-arrow',
      d: `M${String(ROUTE_END.x - 16)},${String(ROUTE_END.y - 10)}L${String(ROUTE_END.x)},${String(ROUTE_END.y)}L${String(ROUTE_END.x - 16)},${String(ROUTE_END.y + 10)}`,
      fill: 'none',
    }),
  );
  route.forEach((node, idx) => {
    appendRouteStop(g, node, idx);
  });
  g.append(
    svgEl('path', {
      class: 'hero-star',
      d: 'M1040,150l6,14l15,1l-12,9l4,15l-13,-8l-13,8l4,-15l-12,-9l15,-1z',
      fill: 'none',
      transform: 'rotate(-8 1040 165)',
    }),
  );
  svg.append(g);
  return d1;
}

/** Creates the halo and core SVG paths for the one-shot golden opening light beam. */
function makeBeamPaths(routeD: string): readonly [SVGPathElement, SVGPathElement] {
  const beamD = routeD.replace(
    /^M[^C]*/,
    `M84,${String(ORIGIN.y)} L${String(ORIGIN.x)},${String(ORIGIN.y)} `,
  );
  const base = {
    d: beamD,
    fill: 'none',
    pathLength: 1000,
    'stroke-dasharray': '140 1140',
    'stroke-dashoffset': '140',
  };
  return [
    svgEl('path', {
      ...base,
      class: 'hero-beam-halo',
      filter: 'url(#sk-beam-glow)',
      opacity: '0.85',
    }),
    svgEl('path', { ...base, class: 'hero-beam-core', opacity: '1' }),
  ];
}

/** Runs the one-shot golden light beam (`School -> route -> CTA card glow -> gone`). */
function launchOpeningBeam(svg: SVGSVGElement, routeD: string, cardEl: HTMLElement): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const [halo, core] = makeBeamPaths(routeD);
  svg.append(halo, core);
  let t0: number | null = null;
  const tick = (ts: number): void => {
    if (!svg.isConnected) return;
    t0 ??= ts;
    const k = Math.min((ts - t0) / 1700, 1);
    const off = (140 - (1 - Math.pow(1 - k, 3)) * 1140).toFixed(1);
    halo.setAttribute('stroke-dashoffset', off);
    core.setAttribute('stroke-dashoffset', off);
    if (k < 1) {
      requestAnimationFrame(tick);
      return;
    }
    cardEl.classList.add('hero-dest--glow');
    halo.classList.add('hero-beam--fade');
    core.classList.add('hero-beam--fade');
    window.setTimeout(() => {
      halo.remove();
      core.remove();
    }, 450);
  };
  window.setTimeout(() => requestAnimationFrame(tick), 250);
}

/** Runs one gentle opening highlighter sweep across the fog unless motion is reduced. */
function startIntroSweep(svg: SVGSVGElement, focusAt: (x: number, y: number) => void): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let t0: number | null = null;
  const sweep = (ts: number): void => {
    if (!svg.isConnected) return;
    t0 ??= ts;
    const k = Math.min((ts - t0) / 4800, 1);
    focusAt(260 + k * 560, ORIGIN.y + Math.sin(k * 7) * 108);
    if (k < 1) requestAnimationFrame(sweep);
    else focusAt(-999, -999);
  };
  window.setTimeout(() => requestAnimationFrame(sweep), 3400);
}

/** Appends one keyboard- and hover-accessible fog lens button to the toolbar. */
function appendLensButton(
  zoneBar: HTMLElement,
  zone: FogFocusZone,
  focusAt: (x: number, y: number) => void,
): void {
  const btn = el(
    'button',
    { type: 'button', class: 'hero-lens-btn mono', 'data-fog-zone': zone.id },
    zone.label,
  );
  const activate = (): void => {
    focusAt(zone.x, zone.y);
  };
  const clear = (): void => {
    focusAt(-999, -999);
  };
  btn.addEventListener('mouseenter', activate);
  btn.addEventListener('focus', activate);
  btn.addEventListener('mouseleave', clear);
  btn.addEventListener('blur', clear);
  btn.addEventListener('click', activate);
  zoneBar.append(btn);
}

/** Wires pointermove, keyboard focus-zone buttons and the gentle intro highlighter sweep. */
function wireFogHighlighter(
  svg: SVGSVGElement,
  handles: readonly FogWordHandle[],
  zoneBar: HTMLElement,
): void {
  const focusAt = (px: number, py: number): void => {
    for (const w of handles) {
      const near = Math.hypot(w.x + 30 - px, w.y - py) < 110;
      w.g.setAttribute('filter', near ? 'none' : (BLUR_FILTERS[w.depth] ?? 'none'));
      w.g.setAttribute('opacity', near ? '1' : (DEPTH_OPACITY[w.depth] ?? '0.7'));
      w.hl.setAttribute('opacity', near ? '0.78' : '0');
    }
  };
  svg.addEventListener('pointermove', (ev) => {
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const pt = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(ctm.inverse());
    focusAt(pt.x, pt.y);
  });
  svg.addEventListener('pointerleave', () => {
    focusAt(-999, -999);
  });
  for (const zone of HERO_FOG_ZONES) appendLensButton(zoneBar, zone, focusAt);
  startIntroSweep(svg, focusAt);
}

/**
 * Builds the complete interactive Sketchbook hero SVG and keyboard lens toolbar,
 * mounting the opening beam targeted at `ctaCard`.
 */
export function buildHeroCanvas(
  data: HeroGraphData,
  ctaCard: HTMLElement,
): { readonly svg: SVGSVGElement; readonly lensBar: HTMLDivElement } {
  const svg = svgEl('svg', {
    class: 'hero-svg',
    viewBox: `0 0 1440 ${String(STAGE_HEIGHT)}`,
    preserveAspectRatio: 'xMidYMid meet',
    role: 'img',
    'aria-label':
      'A notebook page: School and Boards lead to Class 10, then a cloud of pencilled career options; one red-pen route is circled through MPC, B.Tech CSE, and Backend dev to your next move',
  });
  svg.append(buildSvgDefs());
  const linesGroup = svgEl('g', { 'aria-hidden': 'true' });
  const messGroup = svgEl('g', { 'aria-hidden': 'true' });
  svg.append(linesGroup, messGroup);
  const busy: Point[] = [...data.route, ...data.fits];
  const rnd = makeRng(7);
  const handles = data.fogWords.map((word) => placeFogWord(word, busy, rnd, linesGroup, messGroup));
  appendBlueFits(svg, data.fits);
  const routeD = appendRedRoute(svg, data.route);
  appendPrintedStart(svg);
  launchOpeningBeam(svg, routeD, ctaCard);
  const lensBar = el(
    'div',
    { class: 'hero-lens-bar', role: 'group', 'aria-label': 'Highlight notebook fog regions' },
    el('span', { class: 'mono muted' }, 'Highlight fog:'),
  );
  wireFogHighlighter(svg, handles, lensBar);
  return { svg, lensBar };
}
