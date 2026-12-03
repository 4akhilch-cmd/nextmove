/**
 * @module ui/dom
 * Safe DOM builders using `document.createElement`, `createElementNS` and
 * `textContent` only. Rejects inline styles, inline handlers and unsafe URLs.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const FORBIDDEN_ATTRS = new Set(['style', 'srcdoc']);
const URL_ATTRS = new Set(['href', 'src']);
const SAFE_RELATIVE = /^(\/(?!\/)|#)/;

/** Child accepted by the `el` and `svgEl` builders. */
export type DomChild = Node | string | number | false | null | undefined;

/** Attribute map accepted by `el` and `svgEl`. */
export type DomAttrs = Readonly<Record<string, string | number | boolean | undefined>>;

/**
 * Validates a URL for `href` or `src`. Allows `https:` URLs and safe relative
 * paths (`/...` or `#...`), rejecting `javascript:`, `data:` and protocol-relative URLs.
 */
export function safeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  if (SAFE_RELATIVE.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

/** Applies validated attributes to an element without touching `style` or `on*`. */
function applyAttrs(node: Element, attrs: DomAttrs): void {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue;
    const lower = key.toLowerCase();
    if (lower.startsWith('on') || FORBIDDEN_ATTRS.has(lower)) {
      throw new Error(`Disallowed attribute "${key}"`);
    }
    if (value === true) {
      node.setAttribute(key, '');
      continue;
    }
    const text = String(value);
    if (URL_ATTRS.has(lower)) {
      const clean = safeUrl(text);
      if (clean !== null) node.setAttribute(key, clean);
      continue;
    }
    node.setAttribute(key, text);
  }
}

/** Appends text nodes and child nodes safely (never parses HTML). */
function appendChildren(parent: Element, children: readonly DomChild[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      parent.append(document.createTextNode(String(child)));
    } else {
      parent.append(child);
    }
  }
}

/**
 * Creates an HTML element with validated attributes and children.
 * Uses only `document.createElement` and text nodes; never touches `innerHTML`.
 */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs?: DomAttrs,
  ...children: DomChild[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (attrs) applyAttrs(node, attrs);
  appendChildren(node, children);
  return node;
}

/** Creates an SVG element in the SVG namespace with validated attributes. */
export function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs?: DomAttrs,
  ...children: DomChild[]
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  if (attrs) applyAttrs(node, attrs);
  appendChildren(node, children);
  return node;
}

/** Creates a visually hidden span for screen readers. */
export function srOnly(text: string): HTMLSpanElement {
  return el('span', { class: 'sr-only' }, text);
}

/** Replaces all children of a container with the given nodes. */
export function mount(container: Element, ...nodes: Node[]): void {
  container.replaceChildren(...nodes);
}

/** Moves keyboard focus to the active step's `h2[tabindex="-1"]` heading. */
export function focusStepHeading(root: ParentNode = document): void {
  const heading = root.querySelector<HTMLElement>('main h2[tabindex="-1"]');
  heading?.focus();
}
