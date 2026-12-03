/**
 * @module ui/actions
 * Declarative UI action types and a single event-delegation binder. Views attach
 * `data-action` / `data-form` attributes and stay pure; controllers subscribe here.
 */
import type { StepId, SuggestionKind } from './types';

/** Form values emitted when the student submits the profile form. */
export interface ProfileSubmitPayload {
  readonly stage: string;
  readonly name: string;
  readonly year: number | null;
  readonly weeklyHours: number | null;
  readonly targetRole: string;
  readonly interests: readonly string[];
  readonly githubUsername: string;
  readonly selfRatings: Readonly<Record<string, string>>;
}

/** Form values emitted when the student submits the post-Class-10 assessment. */
export interface AssessmentSubmitPayload {
  readonly answers: Readonly<Record<string, string>>;
  readonly budget: string;
  readonly maxYearsToEarn: number;
  readonly willingToRelocate: boolean;
}

/** Form values emitted when the student submits the weekly check-in. */
export interface CheckInSubmitPayload {
  readonly exams: boolean;
  readonly newInterest: boolean;
  readonly interestRole: string;
}

/** Discriminated union of every interactive user intent in NextMove. */
export type UiAction =
  | { readonly type: 'navigate'; readonly step: StepId }
  | { readonly type: 'cycle-theme' }
  | { readonly type: 'dismiss-toast' }
  | { readonly type: 'try-demo' }
  | { readonly type: 'start-fresh' }
  | { readonly type: 'fetch-github'; readonly username: string }
  | { readonly type: 'continue-without-github' }
  | { readonly type: 'submit-profile'; readonly values: ProfileSubmitPayload }
  | { readonly type: 'submit-assessment'; readonly values: AssessmentSubmitPayload }
  | { readonly type: 'select-stream'; readonly streamId: string }
  | { readonly type: 'retry-stream-explanations' }
  | { readonly type: 'select-project'; readonly projectId: string }
  | { readonly type: 'retry-projects' }
  | { readonly type: 'retry-gap-explanations' }
  | { readonly type: 'toggle-opportunity-type'; readonly value: string }
  | { readonly type: 'toggle-eligible-only'; readonly checked: boolean }
  | { readonly type: 'find-live-opportunities' }
  | { readonly type: 'copy-suggestion'; readonly kind: SuggestionKind; readonly text: string }
  | { readonly type: 'retry-polish' }
  | { readonly type: 'toggle-task'; readonly taskId: string; readonly done: boolean }
  | { readonly type: 'download-ics' }
  | { readonly type: 'submit-checkin'; readonly values: CheckInSubmitPayload }
  | { readonly type: 'decide-role-switch'; readonly decision: 'approved' | 'declined' }
  | { readonly type: 'export-state' }
  | { readonly type: 'import-state' };

/** Callback invoked when the user triggers an action. */
export type ActionHandler = (action: UiAction) => void;

const STEP_IDS = new Set<string>([
  'landing',
  'profile',
  'discover',
  'gap',
  'projects',
  'opportunities',
  'polish',
  'week',
]);

const SUGGESTION_KINDS = new Set<string>(['github-bio', 'linkedin-headline', 'about']);

/** Parses an integer form field, returning null when blank or invalid. */
function readInt(data: FormData, key: string): number | null {
  const raw = data.get(key);
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

/** Collects `rating:<skillId>` fields from the profile form. */
function readRatings(data: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of data.entries()) {
    if (key.startsWith('rating:') && typeof value === 'string') {
      out[key.slice('rating:'.length)] = value;
    }
  }
  return out;
}

/** Reads the profile form into a typed payload. */
function readProfileForm(form: HTMLFormElement): ProfileSubmitPayload {
  const data = new FormData(form);
  const str = (k: string): string => {
    const v = data.get(k);
    return typeof v === 'string' ? v.trim() : '';
  };
  return {
    stage: str('stage') || 'college',
    name: str('name'),
    year: readInt(data, 'year'),
    weeklyHours: readInt(data, 'weeklyHours'),
    targetRole: str('targetRole'),
    interests: data.getAll('interests').filter((v): v is string => typeof v === 'string'),
    githubUsername: str('githubUsername'),
    selfRatings: readRatings(data),
  };
}

/** Reads the post-Class-10 assessment form into a typed payload. */
function readAssessmentForm(form: HTMLFormElement): AssessmentSubmitPayload {
  const data = new FormData(form);
  const answers: Record<string, string> = {};
  for (const [key, value] of data.entries()) {
    if (key.startsWith('assess:') && typeof value === 'string') {
      answers[key.slice('assess:'.length)] = value;
    }
  }
  const budget = data.get('budget');
  return {
    answers,
    budget: typeof budget === 'string' && budget ? budget : 'medium',
    maxYearsToEarn: readInt(data, 'maxYearsToEarn') ?? 6,
    willingToRelocate: data.get('willingToRelocate') === 'on',
  };
}

/** Reads the weekly check-in form into a typed payload. */
function readCheckInForm(form: HTMLFormElement): CheckInSubmitPayload {
  const data = new FormData(form);
  const role = data.get('interestRole');
  return {
    exams: data.get('exams') === 'on',
    newInterest: data.get('newInterest') === 'on',
    interestRole: typeof role === 'string' ? role : '',
  };
}

/** Resolves a button click carrying `data-action` into a `UiAction`. */
function actionFromClick(target: HTMLElement, root: HTMLElement): UiAction | null {
  const kind = target.dataset['action'];
  if (!kind) return null;
  const map = simpleClickAction(kind);
  if (map) return map;
  return paramClickAction(kind, target, root);
}

/** Handles parameterless click actions. */
function simpleClickAction(kind: string): UiAction | null {
  switch (kind) {
    case 'cycle-theme':
    case 'dismiss-toast':
    case 'try-demo':
    case 'start-fresh':
    case 'continue-without-github':
    case 'retry-projects':
    case 'retry-gap-explanations':
    case 'retry-stream-explanations':
    case 'find-live-opportunities':
    case 'retry-polish':
    case 'download-ics':
    case 'export-state':
    case 'import-state':
      return { type: kind };
    default:
      return null;
  }
}

/** Handles click actions that carry data attributes. */
function paramClickAction(kind: string, el: HTMLElement, root: HTMLElement): UiAction | null {
  if (kind === 'navigate') {
    const step = el.dataset['step'] ?? '';
    return STEP_IDS.has(step) ? { type: 'navigate', step: step as StepId } : null;
  }
  if (kind === 'fetch-github') {
    const input = root.querySelector<HTMLInputElement>('input[name="githubUsername"]');
    return { type: 'fetch-github', username: input?.value.trim() ?? '' };
  }
  if (kind === 'select-project' && el.dataset['projectId']) {
    return { type: 'select-project', projectId: el.dataset['projectId'] };
  }
  if (kind === 'select-stream' && el.dataset['streamId']) {
    return { type: 'select-stream', streamId: el.dataset['streamId'] };
  }
  if (kind === 'copy-suggestion') {
    const suggestion = el.dataset['suggestion'] ?? '';
    const card = el.closest('[data-suggestion-card]');
    const text = card?.querySelector('[data-copy-source]')?.textContent ?? '';
    if (SUGGESTION_KINDS.has(suggestion)) {
      return { type: 'copy-suggestion', kind: suggestion as SuggestionKind, text };
    }
  }
  if (kind === 'decide-role-switch') {
    const d = el.dataset['decision'];
    if (d === 'approved' || d === 'declined') return { type: 'decide-role-switch', decision: d };
  }
  return null;
}

/** Resolves a `change` event on a delegated checkbox control. */
function actionFromChange(target: HTMLElement): UiAction | null {
  if (!(target instanceof HTMLInputElement)) return null;
  const kind = target.dataset['change'];
  if (kind === 'toggle-task' && target.dataset['taskId']) {
    return { type: 'toggle-task', taskId: target.dataset['taskId'], done: target.checked };
  }
  if (kind === 'toggle-opportunity-type') {
    return { type: 'toggle-opportunity-type', value: target.value };
  }
  if (kind === 'toggle-eligible-only') {
    return { type: 'toggle-eligible-only', checked: target.checked };
  }
  return null;
}

/**
 * Attaches click, change and submit delegation to `root`.
 * Returns a cleanup function that removes all listeners.
 */
export function bindActions(root: HTMLElement, onAction: ActionHandler): () => void {
  const onClick = (event: Event): void => {
    const btn =
      event.target instanceof Element ? event.target.closest<HTMLElement>('[data-action]') : null;
    if (!btn || btn.getAttribute('aria-disabled') === 'true') return;
    const action = actionFromClick(btn, root);
    if (action) onAction(action);
  };
  const onChange = (event: Event): void => {
    if (!(event.target instanceof HTMLElement)) return;
    const action = actionFromChange(event.target);
    if (action) onAction(action);
  };
  const onSubmit = (event: Event): void => {
    if (!(event.target instanceof HTMLFormElement)) return;
    const formName = event.target.dataset['form'];
    if (!formName) return;
    event.preventDefault();
    if (formName === 'profile')
      onAction({ type: 'submit-profile', values: readProfileForm(event.target) });
    if (formName === 'assessment')
      onAction({ type: 'submit-assessment', values: readAssessmentForm(event.target) });
    if (formName === 'checkin')
      onAction({ type: 'submit-checkin', values: readCheckInForm(event.target) });
  };
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  root.addEventListener('submit', onSubmit);
  return () => {
    root.removeEventListener('click', onClick);
    root.removeEventListener('change', onChange);
    root.removeEventListener('submit', onSubmit);
  };
}
