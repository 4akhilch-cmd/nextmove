/**
 * @module ui/views/profile
 * Screen 1: Profile. Student inputs (name, year, weekly hours, target role,
 * interests, optional self-ratings) and GitHub evidence lookup with clear
 * 404 / 403 / network error handling and a "Continue without GitHub" path.
 */
import { el } from '../dom';
import { renderButton, renderExternalLink } from '../components/button';
import { renderCard } from '../components/card';
import { renderChip } from '../components/chip';
import { renderChoiceGroup, renderTextField } from '../components/field';
import { renderStepSection } from '../components/section';
import { renderSkeleton } from '../components/skeleton';
import { renderErrorState } from '../components/states';
import type { EvidenceSummaryVM, GitHubPanelVM, ProfileVM, SelfRatingVM } from '../types';

/** Renders one stat tile inside the GitHub evidence summary. */
function statTile(value: string | number, label: string): HTMLDivElement {
  return el(
    'div',
    { class: 'stat-tile' },
    el('span', { class: 'stat-value' }, String(value)),
    el('span', { class: 'stat-label' }, label),
  );
}

/** Renders the parsed GitHub evidence summary card. */
function renderEvidenceCard(ev: EvidenceSummaryVM): HTMLElement {
  const langs = ev.languages.map((l) => renderChip(`${l.name} · ${l.shareLabel}`, 'primary'));
  const topics = ev.topics.map((t) => renderChip(t, 'neutral'));
  return renderCard({
    variant: 'selected',
    children: [
      el(
        'div',
        { class: 'card-header' },
        el(
          'div',
          { class: 'stack' },
          el('h3', undefined, `@${ev.login}`),
          el(
            'p',
            { class: 'notation muted' },
            `Last push: ${ev.lastPushLabel}${ev.recorded ? ' · Recorded demo snapshot' : ''}`,
          ),
        ),
        renderExternalLink('View on GitHub', ev.profileUrl),
      ),
      el(
        'div',
        { class: 'evidence-stats' },
        statTile(ev.originalRepos, 'Original repos'),
        statTile(ev.readmeRepos, 'With README'),
        statTile(ev.totalStars, 'Total stars'),
      ),
      langs.length > 0 ? el('div', { class: 'cluster' }, ...langs) : null,
      topics.length > 0 ? el('div', { class: 'cluster' }, ...topics) : null,
    ],
  });
}

/** Renders the live GitHub status region (idle, loading, ready, or error). */
function renderGitHubStatus(panel: GitHubPanelVM): HTMLElement {
  let inner: HTMLElement | null = null;
  if (panel.status === 'loading') {
    inner = renderSkeleton('Reading public GitHub repositories…', 'cards', 1);
  } else if (panel.status === 'ready') {
    inner = renderEvidenceCard(panel.evidence);
  } else if (panel.status === 'error') {
    inner = renderErrorState({
      title: 'Could not read that GitHub profile',
      message: panel.message,
      action: {
        label: 'Continue without GitHub',
        variant: 'primary',
        action: 'continue-without-github',
      },
      secondaryAction: { label: 'Try again', icon: 'refresh', action: 'fetch-github' },
    });
  }
  return el('div', { 'aria-live': 'polite' }, inner);
}

/** Renders the GitHub input block and lookup button. */
function renderGitHubSection(vm: ProfileVM): HTMLElement {
  const input = renderTextField({
    id: 'profile-github',
    name: 'githubUsername',
    label: 'GitHub username (optional)',
    value: vm.values.githubUsername,
    placeholder: 'e.g. riya-codes',
    hint: 'Reads only public repos in your browser. Leave blank if you prefer self-ratings.',
    error: vm.errors.githubUsername,
    autocomplete: 'username',
  });
  const fetchBtn = renderButton({
    label: 'Read public repos',
    icon: 'github',
    action: 'fetch-github',
  });
  return renderCard({
    tag: 'div',
    variant: 'sunken',
    children: [el('div', { class: 'github-row' }, input, fetchBtn), renderGitHubStatus(vm.github)],
  });
}

/** Renders optional per-skill self-ratings inside a tidy disclosure. */
function renderSelfRatings(
  ratings: readonly SelfRatingVM[],
  scale: ProfileVM['ratingScale'],
): HTMLDetailsElement | null {
  if (ratings.length === 0) return null;
  const rows = ratings.map((item) => {
    const radios = scale.map((choice) =>
      el(
        'label',
        { class: 'chip-toggle' },
        el('input', {
          type: 'radio',
          name: `rating:${item.skillId}`,
          value: choice.value,
          checked: item.rating === choice.value,
        }),
        el('span', undefined, choice.label),
      ),
    );
    return el(
      'fieldset',
      { class: 'rating-row' },
      el('legend', { class: 'field-label' }, item.skillName),
      el('div', { class: 'rating-options' }, ...radios),
    );
  });
  return el(
    'details',
    { class: 'explainer-disclosure' },
    el(
      'summary',
      { class: 'explainer-summary' },
      el('span', undefined, 'Optional: rate your current skills'),
      renderChip(`${String(ratings.length)} skills`, 'neutral'),
    ),
    el('div', { class: 'explainer-body self-ratings-list' }, ...rows),
  );
}

/** Renders the name and weekly-hours row of the profile form. */
function renderBasicsRow(vm: ProfileVM): HTMLDivElement {
  return el(
    'div',
    { class: 'profile-row' },
    renderTextField({
      id: 'profile-name',
      name: 'name',
      label: 'Your name (optional)',
      value: vm.values.name,
      placeholder: 'e.g. Riya',
      maxLength: vm.limits.maxName,
      error: vm.errors.name,
      autocomplete: 'given-name',
    }),
    renderTextField({
      id: 'profile-hours',
      name: 'weeklyHours',
      label: 'Weekly hours available',
      type: 'number',
      value: vm.values.weeklyHours !== null ? String(vm.values.weeklyHours) : '',
      min: vm.limits.minHours,
      max: vm.limits.maxHours,
      required: true,
      hint: `Between ${String(vm.limits.minHours)} and ${String(vm.limits.maxHours)} hours a week.`,
      error: vm.errors.weeklyHours,
    }),
  );
}

/** Renders the starting stage picker fieldset. */
function renderStageFieldset(vm: ProfileVM): HTMLFieldSetElement {
  return renderChoiceGroup({
    name: 'stage',
    legend: 'Where are you right now?',
    type: 'radio',
    options: vm.stages,
    selected: [vm.values.stage],
    layout: 'tiles-compact',
    required: true,
  });
}

/** Renders the stage, year, target role and interests fieldsets. */
function renderChoiceSections(vm: ProfileVM): readonly HTMLFieldSetElement[] {
  return [
    renderStageFieldset(vm),
    renderChoiceGroup({
      name: 'year',
      legend: 'Year of study',
      type: 'radio',
      options: vm.years,
      selected: vm.values.year !== null ? [String(vm.values.year)] : [],
      layout: 'tiles-compact',
      required: true,
      error: vm.errors.year,
    }),
    renderChoiceGroup({
      name: 'targetRole',
      legend: 'Target role',
      type: 'radio',
      options: vm.roles,
      selected: vm.values.targetRole ? [vm.values.targetRole] : [],
      layout: 'tiles',
      required: true,
      error: vm.errors.targetRole,
    }),
    renderChoiceGroup({
      name: 'interests',
      legend: 'Interests',
      type: 'checkbox',
      options: vm.interests,
      selected: vm.values.interests,
      layout: 'chips',
      hint: `Pick up to ${String(vm.limits.maxInterests)} tags to rank projects and opportunities.`,
      error: vm.errors.interests,
    }),
  ];
}

/** Renders Screen 1 (Profile) form. */
export function renderProfile(vm: ProfileVM): HTMLElement {
  const submitLabel =
    vm.values.stage === 'college' ? 'Check my skill gap' : 'Next: Discover your stream';
  const nav = el(
    'div',
    { class: 'step-nav' },
    renderButton({
      label: 'Back: Start',
      icon: 'arrow-left',
      action: 'navigate',
      data: { step: 'landing' },
    }),
    renderButton({
      label: submitLabel,
      type: 'submit',
      variant: 'primary',
      trailingIcon: 'arrow-right',
    }),
  );
  const form = el(
    'form',
    { class: 'profile-form', 'data-form': 'profile', novalidate: true },
    renderBasicsRow(vm),
    ...renderChoiceSections(vm),
    renderGitHubSection(vm),
    renderSelfRatings(vm.selfRatings, vm.ratingScale),
    nav,
  );
  return renderStepSection({
    step: 'profile',
    heading: 'Tell NextMove where you are',
    lead: 'We combine your GitHub proof and inputs using transparent rules to map your gap.',
    children: [form],
  });
}
