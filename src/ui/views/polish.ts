/**
 * @module ui/views/polish
 * Screen 5: Profile polish (lite). Renders 3 evidence-only copyable blocks:
 * GitHub bio (<=160 chars), LinkedIn headline (<=220 chars), and About (<=600 chars).
 */
import { el } from '../dom';
import { renderButton } from '../components/button';
import { renderCard } from '../components/card';
import { renderChip, renderSourceChip } from '../components/chip';
import { renderStepSection } from '../components/section';
import { renderSkeleton } from '../components/skeleton';
import { renderEmptyState, renderErrorState } from '../components/states';
import type { PolishVM, SuggestionVM } from '../types';

/** Renders one copyable profile suggestion card with character count and evidence chips. */
function renderSuggestionCard(item: SuggestionVM): HTMLElement {
  const length = item.text.length;
  const countText = `${String(length)} / ${String(item.maxChars)} chars`;
  const evidenceChips = item.evidence.map((ev) => renderChip(ev, 'neutral'));
  return renderCard({
    attrs: { 'data-suggestion-card': item.kind },
    children: [
      el(
        'div',
        { class: 'card-header' },
        el(
          'div',
          { class: 'stack' },
          el('h3', undefined, item.label),
          el('p', { class: 'char-count' }, countText),
        ),
        renderButton({
          label: 'Copy',
          ariaLabel: `Copy ${item.label}`,
          icon: 'copy',
          size: 'sm',
          action: 'copy-suggestion',
          data: { suggestion: item.kind },
        }),
      ),
      el('p', { class: 'polish-text', 'data-copy-source': 'true' }, item.text),
      evidenceChips.length > 0
        ? el(
            'div',
            { class: 'cluster' },
            el('span', { class: 'notation muted' }, 'Based on:'),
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
      el('span', { class: 'notation muted' }, 'Built only from your real repos and chosen project'),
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
