/**
 * @module ui/components/sketch
 * Editorial sketchbook primitives: seeded hand-drawn pen-red SVG circle with
 * stroke-dash animation, masking-tape corner strips, Swiss label-maker tags,
 * proofreader strike+caret marks, and editorial folios/footnotes.
 * Built strictly with createElement / createElementNS and textContent (zero inline styles).
 */
import { el, svgEl } from '../dom';

/** Options for rendering a wobbly hand-drawn red-pen circle around an element. */
export interface HandCircleOptions {
  readonly seed?: number;
  readonly rx?: number;
  readonly ry?: number;
  readonly strokeWidth?: number;
  readonly className?: string;
}

/** Deterministic PRNG matching hero-reference.html so circles never jitter between renders. */
function makeRng(initialSeed: number): () => number {
  let seed = Math.max(1, Math.floor(initialSeed) % 2147483647);
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** Builds a wobbly hand-drawn closed-overlap ellipse SVG path string. */
export function buildHandCirclePath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed = 17,
): string {
  const rnd = makeRng(seed);
  const steps = 40;
  const start = rnd() * 6;
  let d = '';
  for (let i = 0; i <= steps + 6; i += 1) {
    const t = start + (i / steps) * Math.PI * 2;
    const wobble = 1 + (rnd() - 0.5) * 0.08 + (i > steps ? 0.05 : 0);
    const x = (cx + Math.cos(t) * rx * wobble).toFixed(1);
    const y = (cy + Math.sin(t) * ry * wobble).toFixed(1);
    d += `${i === 0 ? 'M' : 'L'}${x},${y}`;
  }
  return d;
}

/**
 * Renders a decorative wobbly pen-red SVG ellipse (`aria-hidden="true"`) that
 * self-draws via CSS stroke-dashoffset animation (disabled under reduced motion).
 */
export function renderHandCircle(opts: HandCircleOptions = {}): SVGSVGElement {
  const rx = opts.rx ?? 44;
  const ry = opts.ry ?? 24;
  const pad = 12;
  const w = (rx + pad) * 2;
  const h = (ry + pad) * 2;
  const pathD = buildHandCirclePath(w / 2, h / 2, rx, ry, opts.seed ?? 17);
  const cls = opts.className ? `hand-circle-svg ${opts.className}` : 'hand-circle-svg';
  return svgEl(
    'svg',
    {
      class: cls,
      viewBox: `0 0 ${String(w)} ${String(h)}`,
      preserveAspectRatio: 'none',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    svgEl('path', {
      class: 'hand-circle-path',
      d: pathD,
      fill: 'none',
      'stroke-width': opts.strokeWidth ?? 2.6,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      pathLength: 100,
    }),
  );
}

/** Renders decorative masking-tape strips (`aria-hidden="true"`) for a taped card. */
export function renderTape(mode: 'corners' | 'top' = 'corners'): HTMLSpanElement[] {
  if (mode === 'top') {
    return [el('span', { class: 'tape tape--top', 'aria-hidden': 'true' })];
  }
  return [
    el('span', { class: 'tape tape--tl', 'aria-hidden': 'true' }),
    el('span', { class: 'tape tape--tr', 'aria-hidden': 'true' }),
  ];
}

/** Renders a Swiss black label-maker tag (white bold Inter Tight on solid ink). */
export function renderLabelTag(
  text: string,
  tone: 'ink' | 'pen' | 'blue' = 'ink',
): HTMLSpanElement {
  const cls = tone === 'ink' ? 'label-tag' : `label-tag label-tag--${tone}`;
  return el('span', { class: cls }, text);
}

/**
 * Renders a proofreader edit mark: struck-through old text paired with a pen-red
 * caret (`‸`) insertion for the new text, plus an optional margin note.
 */
export function renderProofMark(oldText: string, newText: string, note?: string): HTMLSpanElement {
  return el(
    'span',
    { class: 'proof-edit' },
    el('del', { class: 'proof-strike' }, oldText),
    ' ',
    el('ins', { class: 'proof-insert' }, el('span', { 'aria-hidden': 'true' }, '‸ '), newText),
    note ? el('span', { class: 'proof-note hand' }, note) : null,
  );
}

/** Renders an editorial folio line (`§ 03 — Skill gap · p. 03`). */
export function renderFolio(num: string, title: string, page?: string): HTMLParagraphElement {
  const suffix = page ? ` · p. ${page}` : '';
  return el(
    'p',
    { class: 'folio mono' },
    el('span', { class: 'folio-sec', 'aria-hidden': 'true' }, '§ '),
    `${num} — ${title}${suffix}`,
  );
}
