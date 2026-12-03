/**
 * @module ui/views/skill-gap
 * Screen 2: Skill gap. Displays the rules-computed readiness ring, Have/Partial/Missing
 * counts, top 3 weighted gaps with Gemini's "why this matters" line, and every role skill
 * with its meter, monospace evidence string and free learning resources.
 */
import { el } from '../dom';
import { renderButton, renderExternalLink } from '../components/button';
import { renderCard } from '../components/card';
import { renderChip, renderSourceChip } from '../components/chip';
import { renderSkillMeter } from '../components/meter';
import { renderProgressRing } from '../components/progress-ring';
import { renderStepSection } from '../components/section';
import { renderSkeleton } from '../components/skeleton';
import { renderEmptyState, renderErrorState } from '../components/states';
import type { GapVM, SkillGapVM, SkillRowVM } from '../types';

/** Renders the readiness progress ring and Have / Partial / Missing totals. */
function renderReadinessSummary(vm: SkillGapVM): HTMLElement {
  const counts = el(
    'div',
    { class: 'cluster' },
    renderChip(`Have: ${String(vm.counts.strong)}`, 'strong'),
    renderChip(`Partial: ${String(vm.counts.partial)}`, 'partial'),
    renderChip(`Missing: ${String(vm.counts.missing)}`, 'missing'),
  );
  return renderCard({
    tag: 'div',
    className: 'gap-summary',
    children: [
      renderProgressRing(vm.readinessPercent, 'Ready'),
      el(
        'div',
        { class: 'gap-summary-copy' },
        el('h3', undefined, `${vm.roleTitle} readiness`),
        el('p', { class: 'muted' }, vm.readinessLabel),
        counts,
      ),
    ],
  });
}

/** Renders the AI "why this matters" region inside a top-gap card. */
function renderWhyBox(why: GapVM['why']): HTMLDivElement {
  if (why.status === 'loading') {
    return el(
      'div',
      { class: 'gap-why', 'aria-live': 'polite' },
      renderSkeleton(why.label, 'lines'),
    );
  }
  if (why.status === 'ready') {
    return el(
      'div',
      { class: 'gap-why', 'aria-live': 'polite' },
      el(
        'div',
        { class: 'cluster' },
        el('strong', undefined, 'Why this matters'),
        renderSourceChip(why.source),
      ),
      el('p', undefined, why.data),
    );
  }
  if (why.status === 'error') {
    return el(
      'div',
      { class: 'gap-why', 'aria-live': 'polite' },
      renderErrorState({
        title: 'Explanation unavailable',
        message: why.message,
        action: { label: 'Retry', size: 'sm', icon: 'refresh', action: 'retry-gap-explanations' },
      }),
    );
  }
  return el('div', { class: 'gap-why', 'aria-live': 'polite' });
}

/** Renders one card in the Top 3 gaps grid. */
function renderTopGapCard(gap: GapVM): HTMLElement {
  const links = gap.skill.learn.map((l) =>
    el('li', undefined, renderExternalLink(l.label, l.href)),
  );
  return renderCard({
    children: [
      el(
        'div',
        { class: 'card-header' },
        el(
          'div',
          { class: 'cluster' },
          el('span', { class: 'gap-rank' }, `#${String(gap.rank)}`),
          el('h4', undefined, gap.skill.name),
        ),
        renderSkillMeter(gap.skill.status),
      ),
      el('p', { class: 'skill-evidence' }, gap.skill.evidence),
      renderWhyBox(gap.why),
      links.length > 0 ? el('ul', { class: 'learn-links' }, ...links) : null,
    ],
  });
}

/** Renders one row in the full skill breakdown list. */
function renderSkillRow(skill: SkillRowVM): HTMLLIElement {
  const links = skill.learn.map((l) => el('li', undefined, renderExternalLink(l.label, l.href)));
  return el(
    'li',
    { class: 'skill-row' },
    el(
      'div',
      { class: 'skill-row-head' },
      el('span', { class: 'skill-name' }, skill.name),
      el(
        'div',
        { class: 'cluster' },
        renderChip(`Weight ${String(skill.weight)}`, 'neutral'),
        renderSkillMeter(skill.status),
      ),
    ),
    el('p', { class: 'skill-evidence' }, skill.evidence),
    links.length > 0 ? el('ul', { class: 'learn-links' }, ...links) : null,
  );
}

/** Renders the top-gaps grid or empty state when all core skills are covered. */
function renderTopGapsBlock(topGaps: readonly GapVM[]): HTMLElement {
  if (topGaps.length === 0) {
    return renderEmptyState({
      title: 'No priority gaps found',
      message: 'Your evidence already covers every core skill for this role.',
      action: {
        label: 'Pick a portfolio project',
        variant: 'primary',
        action: 'navigate',
        data: { step: 'projects' },
      },
    });
  }
  return el(
    'div',
    { class: 'stack' },
    el('h3', undefined, 'Top gaps to close first'),
    el('div', { class: 'top-gaps-grid' }, ...topGaps.map(renderTopGapCard)),
  );
}

/** Renders Screen 2 (Skill gap). */
export function renderSkillGap(vm: SkillGapVM): HTMLElement {
  const allSkillsBlock = el(
    'div',
    { class: 'stack' },
    el('h3', undefined, `All ${String(vm.skills.length)} role skills`),
    el('ul', { class: 'skills-list' }, ...vm.skills.map(renderSkillRow)),
  );
  return renderStepSection({
    step: 'gap',
    heading: `Your skill gap for ${vm.roleTitle}`,
    lead: 'Scores and ratings come strictly from rules; Gemini only explains why each gap matters.',
    backStep: 'profile',
    nextStep: 'projects',
    nextLabel: 'Next: Pick a project',
    children: [
      renderReadinessSummary(vm),
      renderTopGapsBlock(vm.topGaps),
      allSkillsBlock,
      renderButton({
        label: 'Refresh explanations',
        size: 'sm',
        icon: 'refresh',
        action: 'retry-gap-explanations',
      }),
    ],
  });
}
