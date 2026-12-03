/**
 * @module ui/views/discover
 * Screen 1b ("The Sketchbook"): Post-Class-10 / Intermediate Discovery.
 * Pencil-fog stream overview where the recommended/chosen stream is circled
 * in red pen and strong fits get blue-ink ticks, paired with the 10-question
 * assessment and taped stream cards.
 */
import { renderButton, renderExternalLink } from '../components/button';
import { renderCard } from '../components/card';
import { renderChip, renderSourceChip } from '../components/chip';
import { renderCheckboxRow, renderChoiceGroup } from '../components/field';
import { renderStepSection } from '../components/section';
import { renderSkeleton } from '../components/skeleton';
import { renderHandCircle, renderLabelTag } from '../components/sketch';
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

/** Renders the fit mark: red hand-drawn circle on the top/chosen stream, blue tick on fits. */
function renderFitMark(stream: StreamCardVM, circled: boolean, seed: number): HTMLSpanElement {
  if (circled) {
    return el(
      'span',
      { class: 'hand-circle-wrap discover-fit-circled' },
      el('span', { class: 'hand discover-fit-pen' }, `${String(stream.fitPercent)}% fit`),
      renderHandCircle({ rx: 46, ry: 20, seed }),
    );
  }
  const isGoodFit = stream.fitPercent >= 55;
  return el(
    'span',
    { class: isGoodFit ? 'discover-fit-blue hand' : 'chip' },
    isGoodFit ? `✓ ${String(stream.fitPercent)}% fit` : `${String(stream.fitPercent)}% fit`,
  );
}

/** Renders the header row (name, circled/ticked fit %, label-maker category tag). */
function renderStreamHeader(stream: StreamCardVM, circled: boolean, idx: number): HTMLDivElement {
  return el(
    'div',
    { class: 'card-header' },
    el(
      'div',
      { class: 'stack' },
      renderLabelTag(stream.categoryLabel, circled ? 'pen' : 'ink'),
      el('h3', undefined, stream.name),
    ),
    renderFitMark(stream, circled, 31 + idx * 17),
  );
}

/** Renders one clickable pencil-fog stream button inside the ranked cloud. */
function renderFogOption(stream: StreamCardVM, isTop: boolean, idx: number): HTMLButtonElement {
  const isFit = !isTop && stream.fitPercent >= 55;
  const cls = isTop
    ? 'discover-fog-item discover-fog-item--top'
    : isFit
      ? 'discover-fog-item discover-fog-item--fit'
      : 'discover-fog-item discover-fog-item--muted';
  return el(
    'button',
    { type: 'button', class: cls, 'data-action': 'select-stream', 'data-stream-id': stream.id },
    el('span', { class: isTop ? 'label-tag' : 'hand' }, stream.name),
    isTop ? renderHandCircle({ rx: 58, ry: 22, seed: 53 + idx }) : null,
    el(
      'span',
      { class: isTop ? 'mono discover-fog-pct-pen' : 'mono discover-fog-pct' },
      isFit ? `✓ ${String(stream.fitPercent)}%` : `${String(stream.fitPercent)}%`,
    ),
  );
}

/** Renders the pencil-fog overview cloud of all ranked stream options. */
function renderStreamFogStrip(vm: DiscoverVM): HTMLElement {
  const topId = vm.chosenStreamId ?? vm.streams[0]?.id ?? null;
  const items = vm.streams.map((stream, idx) => renderFogOption(stream, stream.id === topId, idx));
  return renderCard({
    tag: 'div',
    taped: true,
    className: 'discover-fog-board',
    children: [
      el(
        'div',
        { class: 'card-header' },
        el('h3', undefined, `Ranked pathways (${vm.profileSummary})`),
        el('span', { class: 'mono muted' }, 'Red circle = top pick · Blue ✓ = strong fit'),
      ),
      el('div', { class: 'discover-fog-cloud' }, ...items),
    ],
  });
}

/** Renders one ranked post-Class-10 taped stream card with trade-offs and Choose button. */
function renderStreamCard(stream: StreamCardVM, isChosen: boolean, idx: number): HTMLElement {
  const circled = isChosen || idx === 0;
  const exams = stream.entranceExams.map((e) => renderChip(e, 'neutral'));
  const reasons = stream.reasons.map((r) => renderChip(r, 'primary'));
  const tradeOffs = stream.tradeOffs.map((t) => el('li', { class: 'checklist-item' }, `– ${t}`));
  const links = stream.sources.map((s) => el('li', undefined, renderExternalLink(s.label, s.href)));
  return renderCard({
    variant: isChosen ? 'selected' : 'default',
    taped: circled ? true : 'top',
    tilt: idx % 2 === 0 ? 'left' : 'right',
    children: [
      renderStreamHeader(stream, circled, idx),
      el('p', { class: 'muted' }, `${stream.summary} (${stream.durationLabel})`),
      reasons.length > 0 ? el('div', { class: 'cluster' }, ...reasons) : null,
      renderStreamWhy(stream.why),
      el(
        'div',
        { class: 'stack' },
        el('strong', { class: 'mono' }, 'Official entrance exams'),
        el('div', { class: 'cluster' }, ...exams),
      ),
      el(
        'div',
        { class: 'stack' },
        el('strong', { class: 'mono' }, 'Honest trade-offs'),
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
    { class: 'profile-form form-sheet', 'data-form': 'assessment' },
    el('p', { class: 'mono muted' }, 'NOTEBOOK CHECK · 10 QUESTIONS · INTEREST + APTITUDE'),
    ...questionGroups,
    renderConstraintsCard(vm),
    el(
      'div',
      { class: 'cluster' },
      renderButton({
        label: vm.assessed ? 'Update ranked options' : 'See my ranked options',
        type: 'submit',
        variant: 'primary',
        trailingIcon: 'arrow-right',
      }),
    ),
  );
}

/** Renders the compact journey-graph summary sheet ("you are here" -> chosen path). */
function renderJourneyCard(vm: DiscoverVM): HTMLElement {
  const pathTags = vm.chosenPathLabels.map((label, idx) =>
    renderLabelTag(label, idx === 0 ? 'pen' : 'ink'),
  );
  return renderCard({
    tag: 'div',
    taped: true,
    children: [
      el('h3', undefined, 'Your Class 10 → first job landscape'),
      el('p', { class: 'mono muted' }, vm.journeySummary),
      el('p', undefined, `You are here: ${vm.currentNodeLabel}`),
      pathTags.length > 0 ? el('div', { class: 'cluster' }, ...pathTags) : null,
    ],
  });
}

/** Renders Screen 1b (Discover post-Class-10 / Intermediate pathways). */
export function renderDiscover(vm: DiscoverVM): HTMLElement {
  const resultsBlock = vm.assessed
    ? el(
        'div',
        { class: 'stack-lg', 'aria-live': 'polite' },
        renderStreamFogStrip(vm),
        el(
          'div',
          { class: 'projects-grid' },
          ...vm.streams.map((s, idx) => renderStreamCard(s, s.id === vm.chosenStreamId, idx)),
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
