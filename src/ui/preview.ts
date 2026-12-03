/**
 * @module ui/preview
 * Interactive design preview harness for NextMove using Riya's realistic
 * sample view-models. Open `/src/ui/preview.html` under `npm run dev` (append
 * `?view=all` to view every screen stacked). Not imported by the production entry.
 */
import '../styles/index.css';
import { bindActions, type UiAction } from './actions';
import { NEXT_THEME, STEP_META, STEP_ORDER } from './constants';
import { el, focusStepHeading, mount } from './dom';
import { renderScreen } from './index';
import {
  SAMPLE_GAP,
  SAMPLE_LANDING,
  SAMPLE_OPPORTUNITIES,
  SAMPLE_POLISH,
  SAMPLE_PROFILE,
  SAMPLE_PROJECTS,
  SAMPLE_ROLE_SWITCH_REROUTE,
  SAMPLE_WEEK,
} from './preview-data';
import { renderShell } from './shell';
import type {
  AiMode,
  OpportunitiesVM,
  ProfileVM,
  ProjectsVM,
  ScreenVM,
  ShellVM,
  StepId,
  StepVM,
  ThemePreference,
  ToastVM,
  WeekVM,
} from './types';

interface PreviewState {
  step: StepId;
  viewAll: boolean;
  ai: AiMode;
  theme: ThemePreference;
  toast: ToastVM | null;
  profile: ProfileVM;
  projects: ProjectsVM;
  opportunities: OpportunitiesVM;
  week: WeekVM;
}

/** Builds stepper items with `done`, `current` and `upcoming` states. */
function buildSteps(current: StepId): readonly StepVM[] {
  const idx = STEP_ORDER.indexOf(current);
  return STEP_ORDER.map((id, i) => ({
    id,
    label: STEP_META[id].label,
    state: i < idx ? 'done' : i === idx ? 'current' : 'upcoming',
  }));
}

/** Resolves the active `ScreenVM` for a given step from preview state. */
function screenForStep(state: PreviewState, step: StepId): ScreenVM {
  switch (step) {
    case 'landing':
      return { step: 'landing', vm: SAMPLE_LANDING };
    case 'profile':
      return { step: 'profile', vm: state.profile };
    case 'discover':
      return { step: 'landing', vm: SAMPLE_LANDING };
    case 'gap':
      return { step: 'gap', vm: SAMPLE_GAP };
    case 'projects':
      return { step: 'projects', vm: state.projects };
    case 'opportunities':
      return { step: 'opportunities', vm: state.opportunities };
    case 'polish':
      return { step: 'polish', vm: SAMPLE_POLISH };
    case 'week':
      return { step: 'week', vm: state.week };
  }
}

/** Applies the selected theme override to `<html data-theme="...">`. */
function applyTheme(theme: ThemePreference): void {
  if (theme === 'system') delete document.documentElement.dataset['theme'];
  else document.documentElement.dataset['theme'] = theme;
}

/** Renders the small preview-only bar for toggling AI mode and stacked view. */
function renderPreviewBar(
  state: PreviewState,
  onToggleAll: () => void,
  onToggleAi: () => void,
): HTMLElement {
  const toggleAllBtn = el(
    'button',
    { type: 'button', class: 'btn btn--sm' },
    state.viewAll ? 'Single-step view' : 'Show all 7 screens',
  );
  toggleAllBtn.addEventListener('click', onToggleAll);
  const toggleAiBtn = el(
    'button',
    { type: 'button', class: 'btn btn--sm' },
    state.ai === 'live' ? 'Simulate offline fallback' : 'Switch to AI: live',
  );
  toggleAiBtn.addEventListener('click', onToggleAi);
  return el(
    'div',
    { class: 'preview-bar', 'aria-label': 'Design preview controls' },
    el(
      'div',
      { class: 'preview-bar-inner' },
      el('strong', undefined, 'NextMove UI Preview · Sample persona: Riya (2nd-year CSE, Backend)'),
      el('div', { class: 'cluster' }, toggleAiBtn, toggleAllBtn),
    ),
  );
}

/** Computes updated weekly task list and progress ring percentage. */
function togglePreviewTask(week: WeekVM, taskId: string, done: boolean): WeekVM {
  const tasks = week.plan.tasks.map((t) => (t.id === taskId ? { ...t, done } : t));
  const doneCount = tasks.filter((t) => t.done).length;
  const percent = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;
  return { ...week, plan: { ...week.plan, tasks, done: doneCount, percent } };
}

/** Updates preview state in response to check-in or role-switch decisions. */
function handleWeekAction(state: PreviewState, action: UiAction): boolean {
  if (action.type === 'toggle-task') {
    state.week = togglePreviewTask(state.week, action.taskId, action.done);
    return true;
  }
  if (action.type === 'submit-checkin') {
    const { exams, newInterest } = action.values;
    const reroute = newInterest
      ? SAMPLE_ROLE_SWITCH_REROUTE
      : {
          kind: exams ? ('exams' as const) : ('steady' as const),
          title: exams ? 'Exam week adjustment' : 'Steady pace for next week',
          reason: exams
            ? 'Exams flagged: next week scales ×0.5 with learn-only tasks.'
            : 'Completion on track: keeping your 8.0 h weekly load.',
          factor: exams ? 0.5 : 1.0,
          nextWeekLabel: exams ? 'Next week: 4.0 hrs/week (learn-only)' : 'Next week: 8.0 hrs/week',
          roleSwitch: null,
        };
    state.week = { ...state.week, checkIn: { ...state.week.checkIn, ...action.values }, reroute };
    state.toast = {
      id: 'checkin',
      tone: 'success',
      message: 'Check-in applied to next week’s plan.',
    };
    return true;
  }
  if (action.type === 'decide-role-switch' && state.week.reroute?.roleSwitch) {
    const roleSwitch = { ...state.week.reroute.roleSwitch, decision: action.decision };
    state.week = { ...state.week, reroute: { ...state.week.reroute, roleSwitch } };
    state.toast = {
      id: 'switch',
      tone: 'info',
      message:
        action.decision === 'approved' ? 'Role switch approved.' : 'Keeping Backend Developer.',
    };
    return true;
  }
  return false;
}

/** Handles opportunity filter and profile-level preview interactions. */
function handleSecondaryAction(state: PreviewState, action: UiAction): boolean {
  if (action.type === 'select-project') {
    state.projects = { ...state.projects, selectedId: action.projectId };
    state.toast = { id: 'proj', tone: 'success', message: 'Project added to your weekly plan.' };
    return true;
  }
  if (action.type === 'toggle-opportunity-type') {
    const types = state.opportunities.filters.types.map((t) =>
      t.value === action.value ? { ...t, checked: !t.checked } : t,
    );
    state.opportunities = {
      ...state.opportunities,
      filters: { ...state.opportunities.filters, types },
    };
    return true;
  }
  if (action.type === 'toggle-eligible-only') {
    state.opportunities = {
      ...state.opportunities,
      filters: { ...state.opportunities.filters, eligibleOnly: action.checked },
    };
    return true;
  }
  if (action.type === 'copy-suggestion') {
    if ('clipboard' in navigator) {
      void navigator.clipboard.writeText(action.text);
    }
    state.toast = {
      id: 'copy',
      tone: 'success',
      message: `Copied ${action.kind.replace('-', ' ')} to clipboard.`,
    };
    return true;
  }
  return false;
}

/** Dispatches any `UiAction` in the interactive preview harness. */
function applyAction(state: PreviewState, action: UiAction): boolean {
  if (action.type === 'navigate') {
    state.step = action.step;
    return true;
  }
  if (action.type === 'try-demo' || action.type === 'start-fresh') {
    state.step = action.type === 'try-demo' ? 'gap' : 'profile';
    state.toast = {
      id: 'start',
      tone: 'info',
      message:
        action.type === 'try-demo'
          ? 'Loaded Riya’s recorded demo profile.'
          : 'Starting with a blank profile.',
    };
    return true;
  }
  if (action.type === 'cycle-theme') {
    state.theme = NEXT_THEME[state.theme];
    applyTheme(state.theme);
    return false;
  }
  if (action.type === 'dismiss-toast') {
    state.toast = null;
    return false;
  }
  if (action.type === 'submit-profile') {
    state.step = 'gap';
    return true;
  }
  if (handleWeekAction(state, action) || handleSecondaryAction(state, action)) return false;
  state.toast = { id: action.type, tone: 'info', message: `Preview action: ${action.type}` };
  return false;
}

/** Creates the initial Riya preview state from URL query parameters. */
function createInitialState(): PreviewState {
  const params = new URLSearchParams(window.location.search);
  const stepParam = params.get('step');
  const step = STEP_ORDER.includes(stepParam as StepId) ? (stepParam as StepId) : 'landing';
  const themeParam = params.get('theme');
  const theme: ThemePreference =
    themeParam === 'dark' || themeParam === 'light' ? themeParam : 'system';
  return {
    step,
    viewAll: params.get('view') === 'all',
    ai: params.get('ai') === 'fallback' ? 'fallback' : 'live',
    theme,
    toast: null,
    profile: SAMPLE_PROFILE,
    projects: SAMPLE_PROJECTS,
    opportunities: SAMPLE_OPPORTUNITIES,
    week: SAMPLE_WEEK,
  };
}

/** Mounts the interactive NextMove UI preview into `#preview-root`. */
export function mountPreview(root: HTMLElement): () => void {
  const state = createInitialState();
  applyTheme(state.theme);

  const render = (moveFocus: boolean): void => {
    const shellVm: ShellVM = {
      steps: buildSteps(state.step),
      current: state.step,
      ai: state.ai,
      theme: state.theme,
      toast: state.toast,
    };
    const content = state.viewAll
      ? el(
          'div',
          { class: 'stack-lg' },
          ...STEP_ORDER.map((s) => renderScreen(screenForStep(state, s))),
        )
      : renderScreen(screenForStep(state, state.step));
    const bar = renderPreviewBar(
      state,
      () => {
        state.viewAll = !state.viewAll;
        render(false);
      },
      () => {
        state.ai = state.ai === 'live' ? 'fallback' : 'live';
        render(false);
      },
    );
    mount(root, bar, renderShell(shellVm, content));
    if (moveFocus && !state.viewAll) focusStepHeading(root);
  };

  render(false);
  return bindActions(root, (action) => {
    const navigated = applyAction(state, action);
    render(navigated);
  });
}

const target = document.getElementById('preview-root');
if (target) mountPreview(target);
