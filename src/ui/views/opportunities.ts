/**
 * @module ui/views/opportunities
 * Screen 4: Opportunities radar. Filterable curated opportunities with usual
 * months strip, official links, Google Calendar reminder links, plus "Find live now"
 * grounded search results labelled with source URLs.
 */
import { UI_CONFIG } from '../constants';
import { el } from '../dom';
import { renderButton, renderExternalLink, renderLinkButton } from '../components/button';
import { renderCard } from '../components/card';
import { renderChip, renderSourceChip } from '../components/chip';
import { renderCheckboxRow, renderChoiceGroup } from '../components/field';
import { renderIcon } from '../components/icon';
import { renderMonthStrip } from '../components/meter';
import { renderStepSection } from '../components/section';
import { renderSkeleton } from '../components/skeleton';
import { renderEmptyState, renderErrorState } from '../components/states';
import type { LiveResultVM, OpportunitiesVM, OpportunityCardVM } from '../types';

/** Renders the opportunity filter bar (category checkboxes + eligibility toggle). */
function renderFilterBar(vm: OpportunitiesVM): HTMLElement {
  const checkedTypes = vm.filters.types.filter((t) => t.checked).map((t) => t.value);
  return renderCard({
    tag: 'div',
    variant: 'sunken',
    className: 'filter-card',
    children: [
      renderChoiceGroup({
        name: 'opportunityType',
        legend: 'Filter by opportunity type',
        type: 'checkbox',
        options: vm.filters.types,
        selected: checkedTypes,
        layout: 'chips',
        changeAction: 'toggle-opportunity-type',
      }),
      el(
        'div',
        { class: 'card-header' },
        renderCheckboxRow({
          id: 'filter-eligible-only',
          name: 'eligibleOnly',
          label: `Only show programs eligible for ${vm.filters.yearLabel}`,
          checked: vm.filters.eligibleOnly,
          changeAction: 'toggle-eligible-only',
        }),
        el(
          'p',
          { class: 'notation muted', 'aria-live': 'polite' },
          `Showing ${String(vm.items.length)} of ${String(vm.totalCount)} curated programs`,
        ),
      ),
    ],
  });
}

/** Renders the action buttons for an opportunity card. */
function renderOpportunityActions(item: OpportunityCardVM): HTMLDivElement {
  return el(
    'div',
    { class: 'cluster' },
    renderLinkButton({
      label: 'Add to Google Calendar',
      href: item.calendarUrl,
      icon: 'calendar',
      size: 'sm',
      external: true,
    }),
    renderLinkButton({
      label: 'Official site',
      href: item.url,
      variant: 'ghost',
      size: 'sm',
      external: true,
    }),
  );
}

/** Renders one curated opportunity card with month strip and Google Calendar button. */
function renderOpportunityCard(item: OpportunityCardVM, currentMonth: number): HTMLElement {
  const reasons = item.fitReasons.map((r) => renderChip(r, 'primary'));
  return renderCard({
    children: [
      el(
        'div',
        { class: 'card-header' },
        el(
          'div',
          { class: 'stack' },
          el('h3', undefined, item.name),
          el('p', { class: 'opp-meta' }, item.organiser),
        ),
        renderChip(item.typeLabel, 'neutral'),
      ),
      el('p', { class: 'opp-meta' }, item.eligibility),
      el(
        'div',
        { class: 'stack' },
        renderMonthStrip(item.usualMonths, currentMonth),
        el(
          'p',
          { class: 'notation muted' },
          `Usual months: ${item.usualMonthsLabel} · ${item.nextWindowLabel}`,
        ),
      ),
      reasons.length > 0 ? el('div', { class: 'cluster' }, ...reasons) : null,
      renderOpportunityActions(item),
    ],
  });
}

/** Renders one live grounded search result card with source URL. */
function renderLiveCard(item: LiveResultVM): HTMLElement {
  return renderCard({
    children: [
      el('h4', undefined, item.title),
      el('p', { class: 'muted' }, item.summary),
      el('div', { class: 'cluster' }, renderExternalLink(item.sourceLabel, item.sourceUrl)),
    ],
  });
}

/** Renders the live-search results body (idle / loading / ready / error). */
function renderLiveBody(live: OpportunitiesVM['live']): HTMLElement | null {
  if (live.status === 'idle') return null;
  if (live.status === 'loading') {
    return renderSkeleton(live.label, 'cards', 2);
  }
  if (live.status === 'error') {
    return renderErrorState({
      title: 'Live search unavailable',
      message: live.message,
      action: {
        label: 'Try live search again',
        size: 'sm',
        icon: 'refresh',
        action: 'find-live-opportunities',
      },
    });
  }
  if (live.data.length === 0) {
    return renderEmptyState({
      title: 'No live listings matched right now',
      message: 'Use the curated radar above to set reminders for upcoming recurring windows.',
    });
  }
  return el(
    'div',
    { class: 'stack' },
    el(
      'div',
      { class: 'live-notice' },
      renderIcon('info', 'sm'),
      el('span', undefined, UI_CONFIG.liveResultNotice),
      renderSourceChip(live.source),
    ),
    el('div', { class: 'opp-grid' }, ...live.data.map(renderLiveCard)),
  );
}

/** Renders the "Find live now" grounded search panel. */
function renderLiveSection(live: OpportunitiesVM['live']): HTMLElement {
  const header = el(
    'div',
    { class: 'live-banner' },
    el(
      'div',
      { class: 'stack' },
      el('h3', undefined, 'Find live opportunities right now'),
      el(
        'p',
        { class: 'muted' },
        'Uses Gemini with Google Search grounding to find up to 5 current openings with source links.',
      ),
    ),
    renderButton({
      label: live.status === 'loading' ? 'Searching…' : 'Find live now',
      variant: 'accent',
      icon: 'search',
      action: 'find-live-opportunities',
      disabled: live.status === 'loading',
    }),
  );
  return renderCard({
    tag: 'section',
    children: [header, el('div', { 'aria-live': 'polite' }, renderLiveBody(live))],
  });
}

/** Renders Screen 4 (Opportunities radar + Find live now). */
export function renderOpportunities(vm: OpportunitiesVM): HTMLElement {
  const radar =
    vm.items.length > 0
      ? el(
          'div',
          { class: 'opp-grid' },
          ...vm.items.map((item) => renderOpportunityCard(item, vm.currentMonth)),
        )
      : renderEmptyState({
          title: 'No opportunities match those filters',
          message: 'Turn on another category or relax the year filter to see more programs.',
        });
  return renderStepSection({
    step: 'opportunities',
    heading: 'Opportunities radar',
    lead: 'Recurring, verifiable programs ranked by your year, role and interests—usual months only, never invented deadlines.',
    backStep: 'projects',
    nextStep: 'polish',
    nextLabel: 'Next: Profile polish',
    children: [renderFilterBar(vm), radar, renderLiveSection(vm.live)],
  });
}
