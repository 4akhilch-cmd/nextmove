/**
 * @module ui/views/projects
 * Screen 3 ("The Sketchbook"): Projects as three taped index cards.
 * The chosen project is circled in red pen; README checklist items render as
 * hand-ticked boxes.
 */
import { el } from '../dom';
import { renderButton } from '../components/button';
import { renderCard } from '../components/card';
import { renderChip, renderSourceChip } from '../components/chip';
import { renderStepSection } from '../components/section';
import { renderSkeleton } from '../components/skeleton';
import { renderHandCircle, renderLabelTag } from '../components/sketch';
import { renderEmptyState, renderErrorState } from '../components/states';
import type { MilestoneVM, ProjectCardVM, ProjectsVM } from '../types';

/** Renders one milestone line with its hour estimate and week label. */
function renderMilestone(m: MilestoneVM, index: number): HTMLLIElement {
  return el(
    'li',
    { class: 'milestone-item' },
    el('span', undefined, `${String(index + 1)}. ${m.title}`),
    el('span', { class: 'milestone-meta' }, `${String(m.hours)} h · ${m.weekLabel}`),
  );
}

/** Renders the collapsible README checklist block with hand-ticked boxes. */
function renderChecklist(items: readonly string[]): HTMLDetailsElement {
  const list = items.map((item) =>
    el(
      'li',
      { class: 'checklist-item' },
      el('span', { class: 'checklist-box hand', 'aria-hidden': 'true' }, '✓'),
      el('span', undefined, item),
    ),
  );
  return el(
    'details',
    undefined,
    el('summary', { class: 'field-label' }, `README checklist (${String(items.length)} items)`),
    el('ul', { class: 'checklist' }, ...list),
  );
}

/** Renders the top-right status badge (red hand-circled when selected). */
function renderProjectBadge(project: ProjectCardVM, isSelected: boolean, idx: number): HTMLElement {
  if (!isSelected) return renderChip(project.totalLabel, 'neutral');
  return el(
    'span',
    { class: 'hand-circle-wrap project-picked-badge' },
    renderLabelTag('In your plan', 'pen'),
    renderHandCircle({ rx: 56, ry: 18, seed: 71 + idx * 11 }),
  );
}

/** Renders the index-card header (card number, title and optional circled chosen badge). */
function renderProjectHead(
  project: ProjectCardVM,
  isSelected: boolean,
  idx: number,
): HTMLDivElement {
  return el(
    'div',
    { class: 'card-header index-card-head' },
    el(
      'div',
      { class: 'stack' },
      el('span', { class: 'mono muted' }, `INDEX CARD 0${String(idx + 1)} · ${project.totalLabel}`),
      el('h3', undefined, project.title),
    ),
    renderProjectBadge(project, isSelected, idx),
  );
}

/** Renders one taped portfolio index card. */
function renderProjectCard(project: ProjectCardVM, isSelected: boolean, idx: number): HTMLElement {
  const skills = project.skills.map((s) =>
    renderChip(s.closesGap ? `${s.name} (gap)` : s.name, s.closesGap ? 'accent' : 'neutral'),
  );
  const recruiter = el(
    'div',
    { class: 'recruiter-box' },
    el('strong', undefined, 'What a recruiter sees: '),
    project.recruiterSees,
  );
  return renderCard({
    variant: isSelected ? 'selected' : 'default',
    taped: true,
    tilt: idx === 0 ? 'left' : idx === 2 ? 'right' : undefined,
    className: 'index-card',
    children: [
      renderProjectHead(project, isSelected, idx),
      el('p', { class: 'muted' }, project.pitch),
      el('div', { class: 'cluster' }, ...skills),
      el(
        'div',
        { class: 'stack' },
        el('h4', { class: 'mono' }, '4 weekly milestones'),
        el('ol', { class: 'milestones-list' }, ...project.milestones.map(renderMilestone)),
      ),
      recruiter,
      renderChecklist(project.readmeChecklist),
      renderButton({
        label: isSelected ? 'Selected for your plan' : 'Pick this project',
        variant: isSelected ? 'primary' : 'default',
        icon: isSelected ? 'check' : 'path',
        pressed: isSelected,
        action: 'select-project',
        data: { projectId: project.id },
      }),
    ],
  });
}

/** Renders the ready 3-card projects grid. */
function renderReadyIdeas(
  source: 'ai' | 'fallback',
  projects: readonly ProjectCardVM[],
  selectedId: string | null,
): HTMLElement {
  return el(
    'div',
    { class: 'stack', 'aria-live': 'polite' },
    el(
      'div',
      { class: 'cluster' },
      renderSourceChip(source),
      el('span', { class: 'mono muted' }, 'Hours scaled to your weekly budget'),
    ),
    el(
      'div',
      { class: 'projects-grid' },
      ...projects.map((p, idx) => renderProjectCard(p, p.id === selectedId, idx)),
    ),
  );
}

/** Renders the loadable project ideas region (loading / error / ready / empty). */
function renderIdeasRegion(vm: ProjectsVM): HTMLElement {
  const { ideas } = vm;
  if (ideas.status === 'loading') {
    return el(
      'div',
      { 'aria-live': 'polite' },
      renderSkeleton('Generating portfolio project ideas…', 'cards', 3),
    );
  }
  if (ideas.status === 'error') {
    return renderErrorState({
      title: 'Could not load project ideas',
      message: ideas.message,
      action: { label: 'Try again', variant: 'primary', icon: 'refresh', action: 'retry-projects' },
    });
  }
  if (ideas.status === 'idle' || ideas.data.length === 0) {
    return renderEmptyState({
      title: 'No project ideas yet',
      message: 'Complete your profile first to get 3 tailored project ideas.',
      action: {
        label: 'Go to profile',
        variant: 'primary',
        action: 'navigate',
        data: { step: 'profile' },
      },
    });
  }
  return renderReadyIdeas(ideas.source, ideas.data, vm.selectedId);
}

/** Renders Screen 3 (Projects) as three taped index cards. */
export function renderProjects(vm: ProjectsVM): HTMLElement {
  return renderStepSection({
    step: 'projects',
    heading: `Build one ${vm.roleTitle} project`,
    lead: 'Every project closes your top gaps and breaks into 4 weekly milestones.',
    backStep: 'gap',
    nextStep: 'opportunities',
    nextLabel: 'Next: Opportunities radar',
    children: [renderIdeasRegion(vm)],
  });
}
