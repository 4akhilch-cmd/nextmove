/**
 * @module ui/views/discover
 * Screen 1b (Phase 6): Post-Class-10 / Intermediate Discovery.
 * Minimal, functional UI built strictly with existing components:
 * 10-question interest + aptitude check -> ranked Telangana/India pathways
 * with fit %, entrance exams, honest trade-offs, Gemini "why this fits",
 * official links, and journey graph preview.
 */
import { renderButton, renderExternalLink } from '../components/button';
import { renderCard } from '../components/card';
import { renderChip, renderSourceChip } from '../components/chip';
import { renderCheckboxRow, renderChoiceGroup } from '../components/field';
import { renderStepSection } from '../components/section';
import { renderSkeleton } from '../components/skeleton';
import { renderErrorState } from '../components/states';
import { el } from '../dom';
import type { DiscoverVM, StreamCardVM } from '../types';

/** Renders the Gemini/fallback "why this fits" region inside a stream card. */
function renderStreamWhy(why: StreamCardVM['why']): HTMLDivElement | null {
  if (why.status === 'idle') return null;
  if (why.status === 'loading') {
    return el(
      'div',
      { class: 'gap-why', 'aria-live': 'polite' },
      renderSkeleton(why.label, 'lines'),
    );
  }
  if (why.status === 'error') {
    return el(
      'div',
      { class: 'gap-why', 'aria-live': 'polite' },
      renderErrorState({
        title: 'Explanation unavailable',
        message: why.message,
        action: {
          label: 'Retry',
          size: 'sm',
          icon: 'refresh',
          action: 'retry-stream-explanations',
        },
      }),
    );
  }
  return el(
    'div',
    { class: 'gap-why', 'aria-live': 'polite' },
    el(
      'div',
      { class: 'cluster' },
      el('strong', undefined, 'Why this fits'),
      renderSourceChip(why.source),
    ),
    el('p', undefined, why.data),
  );
}

/** Renders the header row (name, fit % chip, category chip) of a stream card. */
function renderStreamHeader(stream: StreamCardVM): HTMLDivElement {
  return el(
    'div',
    { class: 'card-header' },
    el('h3', undefined, stream.name),
    el(
      'div',
      { class: 'cluster' },
      renderChip(
        `${String(stream.fitPercent)}% fit`,
        stream.fitPercent >= 65 ? 'strong' : 'partial',
      ),
      renderChip(stream.categoryLabel, 'neutral'),
    ),
  );
}

/** Renders one ranked post-Class-10 stream card with trade-offs and Choose button. */
function renderStreamCard(stream: StreamCardVM, isChosen: boolean): HTMLElement {
  const exams = stream.entranceExams.map((e) => renderChip(e, 'neutral'));
  const reasons = stream.reasons.map((r) => renderChip(r, 'primary'));
  const tradeOffs = stream.tradeOffs.map((t) => el('li', undefined, t));
  const links = stream.sources.map((s) => el('li', undefined, renderExternalLink(s.label, s.href)));
  return renderCard({
    variant: isChosen ? 'selected' : 'default',
    children: [
      renderStreamHeader(stream),
      el('p', { class: 'muted' }, `${stream.summary} (${stream.durationLabel})`),
      reasons.length > 0 ? el('div', { class: 'cluster' }, ...reasons) : null,
      renderStreamWhy(stream.why),
      el(
        'div',
        { class: 'stack' },
        el('strong', undefined, 'Official entrance exams'),
        el('div', { class: 'cluster' }, ...exams),
      ),
      el(
        'div',
        { class: 'stack' },
        el('strong', undefined, 'Honest trade-offs'),
        el('ul', { class: 'checklist' }, ...tradeOffs),
      ),
      links.length > 0 ? el('ul', { class: 'learn-links' }, ...links) : null,
      renderButton({
        label: isChosen ? 'Chosen path — continue' : 'Choose this path',
        variant: isChosen ? 'primary' : 'accent',
        icon: isChosen ? 'check' : 'path',
        pressed: isChosen,
        action: 'select-stream',
        data: { streamId: stream.id },
      }),
    ],
  });
}

/** Renders the practical constraints card (budget, earning timeline, relocation). */
function renderConstraintsCard(vm: DiscoverVM): HTMLElement {
  return renderCard({
    tag: 'div',
    variant: 'sunken',
    children: [
      el('h3', undefined, 'Practical constraints'),
      renderChoiceGroup({
        name: 'budget',
        legend: 'Budget sensitivity',
        type: 'radio',
        options: vm.budgetOptions,
        selected: [vm.constraints.budget],
        layout: 'chips',
      }),
      renderChoiceGroup({
        name: 'maxYearsToEarn',
        legend: 'Preferred timeline before earning',
        type: 'radio',
        options: vm.earningOptions,
        selected: [String(vm.constraints.maxYearsToEarn)],
        layout: 'chips',
      }),
      renderCheckboxRow({
        id: 'discover-relocate',
        name: 'willingToRelocate',
        label: 'Open to relocating for a residential institute or academy',
        checked: vm.constraints.willingToRelocate,
      }),
    ],
  });
}

/** Renders the 10-question interest + aptitude assessment and constraint form. */
function renderAssessmentForm(vm: DiscoverVM): HTMLElement {
  const questionGroups = vm.questions.map((q, idx) =>
    renderChoiceGroup({
      name: `assess:${q.id}`,
      legend: `${String(idx + 1)}. ${q.prompt}`,
      type: 'radio',
      options: q.options,
      selected: q.selectedOptionId ? [q.selectedOptionId] : [],
      layout: 'tiles-compact',
      required: true,
    }),
  );
  return el(
    'form',
    { class: 'profile-form', 'data-form': 'assessment' },
    ...questionGroups,
    renderConstraintsCard(vm),
    el(
      'div',
      { class: 'cluster' },
      renderButton({
        label: vm.assessed ? 'Update ranked options' : 'See my ranked options',
        type: 'submit',
        variant: 'primary',
        icon: 'path',
      }),
    ),
  );
}

/** Renders the compact journey-graph summary card ("you are here" -> chosen path). */
function renderJourneyCard(vm: DiscoverVM): HTMLElement {
  const pathChips = vm.chosenPathLabels.map((label, idx) =>
    renderChip(label, idx === 0 ? 'accent' : 'primary'),
  );
  return renderCard({
    tag: 'div',
    variant: 'sunken',
    children: [
      el('h3', undefined, 'Your Class 10 → first job landscape'),
      el('p', { class: 'notation muted' }, vm.journeySummary),
      el('p', undefined, `You are here: ${vm.currentNodeLabel}`),
      pathChips.length > 0 ? el('div', { class: 'cluster' }, ...pathChips) : null,
    ],
  });
}

/** Renders Screen 1b (Discover post-Class-10 / Intermediate pathways). */
export function renderDiscover(vm: DiscoverVM): HTMLElement {
  const resultsBlock = vm.assessed
    ? el(
        'div',
        { class: 'stack', 'aria-live': 'polite' },
        el('h3', undefined, `Ranked pathways (${vm.profileSummary})`),
        el(
          'div',
          { class: 'projects-grid' },
          ...vm.streams.map((s) => renderStreamCard(s, s.id === vm.chosenStreamId)),
        ),
      )
    : null;
  return renderStepSection({
    step: 'discover',
    heading: `Discover your path (${vm.stageLabel})`,
    lead: 'Answer 10 short interest and aptitude questions to rank real Telangana & India pathways with honest trade-offs — no fees, cutoffs or invented dates.',
    backStep: 'profile',
    nextStep: vm.chosenStreamId ? 'gap' : undefined,
    nextLabel: 'Next: Skill gap',
    children: [renderJourneyCard(vm), renderAssessmentForm(vm), resultsBlock],
  });
}
