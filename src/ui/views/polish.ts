/**
 * @module ui/views/polish
 * Screen 5 ("The Sketchbook"): Profile polish (lite) as taped editorial proof
 * sheets — GitHub bio (<=160), LinkedIn headline (<=220) and About (<=600).
 */
import { el } from '../dom';
import { renderButton } from '../components/button';
import { renderCard } from '../components/card';
import { renderChip, renderSourceChip } from '../components/chip';
import { renderStepSection } from '../components/section';
import { renderSkeleton } from '../components/skeleton';
import { renderLabelTag } from '../components/sketch';
import { renderEmptyState, renderErrorState } from '../components/states';
import type { PolishVM, SuggestionVM } from '../types';

/** Renders the header row (label-maker tag, char count, Copy button) of a proof sheet. */
function renderSuggestionHeader(item: SuggestionVM): HTMLDivElement {
  const countText = `${String(item.text.length)} / ${String(item.maxChars)} chars`;
  return el(
    'div',
    { class: 'card-header' },
    el(
      'div',
      { class: 'stack' },
      el(
        'div',
        { class: 'cluster' },
        renderLabelTag(item.label),
        el('span', { class: 'char-count' }, countText),
      ),
      el('h3', { class: 'sr-only' }, item.label),
    ),
    renderButton({
      label: 'Copy',
      ariaLabel: `Copy ${item.label}`,
      icon: 'copy',
      size: 'sm',
      variant: 'primary',
      action: 'copy-suggestion',
      data: { suggestion: item.kind },
    }),
  );
}

/** Renders one copyable editorial proof sheet with char count and evidence stamps. */
function renderSuggestionCard(item: SuggestionVM, idx: number): HTMLElement {
  const evidenceChips = item.evidence.map((ev) => renderChip(ev, 'neutral'));
  return renderCard({
    taped: 'top',
    tilt: idx % 2 === 0 ? 'left' : 'right',
    attrs: { 'data-suggestion-card': item.kind },
    children: [
      renderSuggestionHeader(item),
      el('p', { class: 'polish-text', 'data-copy-source': 'true' }, item.text),
      evidenceChips.length > 0
        ? el(
            'div',
            { class: 'cluster' },
            el('span', { class: 'mono muted' }, 'Proof used:'),
            ...evidenceChips,
          )
        : null,
    ],
  });
}

/** Renders the ready list of 3 profile polish cards. */
function renderReadySuggestions(
  source: 'ai' | 'fallback',
  items: readonly SuggestionVM[],
): HTMLElement {
  return el(
    'div',
    { class: 'stack', 'aria-live': 'polite' },
    el(
      'div',
      { class: 'cluster' },
      renderSourceChip(source),
      el('span', { class: 'mono muted' }, 'Built only from your real repos and chosen project'),
    ),
    el('div', { class: 'polish-grid' }, ...items.map(renderSuggestionCard)),
  );
}

/** Renders the loadable polish suggestions region. */
function renderSuggestionsRegion(vm: PolishVM): HTMLElement {
  const { suggestions } = vm;
  if (suggestions.status === 'loading') {
    return el(
      'div',
      { 'aria-live': 'polite' },
      renderSkeleton('Drafting evidence-based profile copy…', 'cards', 3),
    );
  }
  if (suggestions.status === 'error') {
    return renderErrorState({
      title: 'Could not generate profile suggestions',
      message: suggestions.message,
      action: { label: 'Try again', variant: 'primary', icon: 'refresh', action: 'retry-polish' },
    });
  }
  if (suggestions.status === 'idle' || suggestions.data.length === 0) {
    return renderEmptyState({
      title: 'No profile suggestions yet',
      message:
        'Finish your profile and skill gap so NextMove can write copy grounded in real evidence.',
      action: {
        label: 'Go to profile',
        variant: 'primary',
        action: 'navigate',
        data: { step: 'profile' },
      },
    });
  }
  return renderReadySuggestions(suggestions.source, suggestions.data);
}

/** Renders Screen 5 (Profile polish lite). */
export function renderPolish(vm: PolishVM): HTMLElement {
  return renderStepSection({
    step: 'polish',
    heading: 'Polish your public profile',
    lead: 'Three honest drafts grounded in what you have actually built—no buzzwords, no resume fluff.',
    backStep: 'opportunities',
    nextStep: 'week',
    nextLabel: 'Next: This week plan',
    children: [renderSuggestionsRegion(vm)],
  });
}
