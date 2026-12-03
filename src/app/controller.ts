/**
 * @module app/controller
 * Main browser controller for NextMove: mounts the WCAG 2.2 AA shell, manages
 * step routing with heading focus, handles every declarative `UiAction`, and
 * coordinates `localStorage` persistence, `.ics` downloads and JSON export/import.
 */
import { BUDGET_LEVELS, EDUCATION_STAGES, INTEREST_TAGS, ROLE_IDS, SELF_RATINGS } from '../config';
import { exportWeeklyPlanToIcs } from '../core/ics';
import { planCompletion } from '../core/planner';
import { evaluateCheckIn, resolveRoleSwitch } from '../core/reroute';
import { getRole, getStream, ROLES, STREAMS } from '../data/curated';
import type { BudgetLevel, EducationStage, InterestTag, RoleId, SelfRating } from '../data/schemas';
import {
  bindActions,
  type AssessmentSubmitPayload,
  type CheckInSubmitPayload,
  type UiAction,
} from '../ui/actions';
import { NEXT_THEME } from '../ui/constants';
import { focusStepHeading, mount } from '../ui/dom';
import { renderScreen } from '../ui/index';
import { renderShell } from '../ui/shell';
import type { AiMode, StepId, ThemePreference, ToastVM } from '../ui/types';
import {
  applyApiResultSource,
  applyHealthCheck,
  createAiStatusTracker,
  createToastTimer,
  type ToastTimerController,
} from './ai-status';
import { checkAiHealth, lookupGitHubProfile } from './api-client';
import {
  buildPlanForState,
  ensureAndPolishWeek,
  loadGapExplanations,
  loadLiveSearch,
  loadMatchBoost,
  loadPolishSuggestions,
  loadProjectIdeas,
  loadStreamExplanations,
  toggleOppType,
  validateProfileSubmit,
  type AppContext,
} from './loaders';
import {
  createDemoState,
  defaultAlternateRole,
  exportStateJson,
  importStateJson,
  loadPersistedState,
  savePersistedState,
  todayIsoDate,
} from './state';
import { buildScreenVM, buildShellVM, stepsForStage, type RuntimeViewState } from './view-models';

const VALID_ROLES = new Set<string>(ROLE_IDS);
const VALID_STAGES = new Set<string>(EDUCATION_STAGES);
const VALID_BUDGETS = new Set<string>(BUDGET_LEVELS);
const VALID_INTERESTS = new Set<string>(INTEREST_TAGS);
const VALID_RATINGS = new Set<string>(SELF_RATINGS);

/** Applies `<html data-theme="...">` override or removes it for system auto. */
function applyTheme(theme: ThemePreference): void {
  if (theme === 'system') delete document.documentElement.dataset['theme'];
  else document.documentElement.dataset['theme'] = theme;
}

/** Triggers a browser download of a text file via a temporary Blob URL. */
function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/** Creates the fresh non-persisted runtime state. */
function createRuntime(todayIso: string): RuntimeViewState {
  return {
    aiMode: 'checking',
    toast: null,
    profileErrors: {},
    githubPanel: { status: 'idle' },
    streamExplanations: { status: 'idle' },
    gapExplanations: { status: 'idle' },
    projectsLoadable: { status: 'idle' },
    matchBoost: null,
    liveOpportunities: { status: 'idle' },
    polishSuggestions: { status: 'idle' },
    weekLoading: false,
    weekPolishedKey: null,
    todayIso,
  };
}

/** Resets AI-backed caches in runtime state when profile or role changes meaningfully. */
function resetAiRuntime(runtime: RuntimeViewState): RuntimeViewState {
  return {
    ...runtime,
    streamExplanations: { status: 'idle' },
    gapExplanations: { status: 'idle' },
    projectsLoadable: { status: 'idle' },
    matchBoost: null,
    liveOpportunities: { status: 'idle' },
    polishSuggestions: { status: 'idle' },
    weekPolishedKey: null,
  };
}

interface ControllerContext extends AppContext {
  readonly applyHealth: (mode: AiMode) => void;
  readonly toastTimer: ToastTimerController;
}

/** Shows a polite toast message and schedules auto-dismiss for non-error toasts. */
function showToast(ctx: AppContext, tone: 'success' | 'info' | 'error', message: string): void {
  const toast: ToastVM = { id: `${tone}-${String(Date.now())}`, tone, message };
  ctx.runtime = { ...ctx.runtime, toast };
  (ctx as Partial<ControllerContext>).toastTimer?.schedule(toast);
}

/** Preserves unsaved profile form edits before an async GitHub lookup re-renders. */
function syncProfileDraftFromDom(root: HTMLElement, ctx: AppContext): void {
  const form = root.querySelector<HTMLFormElement>('form[data-form="profile"]');
  if (!form) return;
  const data = new FormData(form);
  const readStr = (k: string): string => {
    const v = data.get(k);
    return typeof v === 'string' ? v.trim() : '';
  };
  const yearRaw = Number.parseInt(readStr('year'), 10);
  const hoursRaw = Number.parseInt(readStr('weeklyHours'), 10);
  const roleRaw = readStr('targetRole');
  const stageRaw = readStr('stage');
  const ratings: Record<string, SelfRating> = { ...ctx.state.profile.selfRatings };
  for (const [k, v] of data.entries()) {
    if (k.startsWith('rating:') && typeof v === 'string' && VALID_RATINGS.has(v)) {
      ratings[k.slice('rating:'.length)] = v as SelfRating;
    }
  }
  ctx.state = {
    ...ctx.state,
    stage: VALID_STAGES.has(stageRaw) ? (stageRaw as EducationStage) : ctx.state.stage,
    profile: {
      name: readStr('name'),
      year: Number.isNaN(yearRaw) ? ctx.state.profile.year : yearRaw,
      weeklyHours: Number.isNaN(hoursRaw) ? ctx.state.profile.weeklyHours : hoursRaw,
      targetRole: VALID_ROLES.has(roleRaw) ? (roleRaw as RoleId) : ctx.state.profile.targetRole,
      interests: data
        .getAll('interests')
        .filter((v): v is InterestTag => typeof v === 'string' && VALID_INTERESTS.has(v)),
      githubUsername: readStr('githubUsername'),
      selfRatings: ratings,
    },
  };
}

/** Triggers lazy data loads when entering a step. */
function enterStep(ctx: AppContext, step: StepId): void {
  if (!ctx.state.profileReady) return;
  if (step === 'gap' && ctx.runtime.gapExplanations.status === 'idle') {
    void loadGapExplanations(ctx);
  } else if (step === 'projects' && ctx.runtime.projectsLoadable.status === 'idle') {
    void loadProjectIdeas(ctx);
  } else if (step === 'opportunities' && ctx.runtime.matchBoost === null) {
    void loadMatchBoost(ctx);
  } else if (step === 'polish' && ctx.runtime.polishSuggestions.status === 'idle') {
    void loadPolishSuggestions(ctx);
  } else if (step === 'week') {
    const planNum = ctx.state.currentWeek?.weekNumber ?? 1;
    const key = `${String(planNum)}:${ctx.state.selectedProjectId ?? ''}:${ctx.state.profile.targetRole}`;
    if (!ctx.state.currentWeek || ctx.runtime.weekPolishedKey !== key) {
      void ensureAndPolishWeek(ctx);
    }
  }
}

/** Navigates to a step if unlocked, persists, moves focus and triggers step loaders. */
function navigateTo(ctx: AppContext, step: StepId): void {
  const order = stepsForStage(ctx.state.stage);
  if (!order.includes(step)) return;
  const locked =
    !ctx.state.profileReady && step !== 'landing' && step !== 'profile' && step !== 'discover';
  if (locked) return;
  ctx.state = { ...ctx.state, step };
  ctx.persist();
  ctx.render(true);
  enterStep(ctx, step);
}

/** Handles GitHub lookup from the browser with clear 404/403/network fallback. */
async function handleGitHubLookup(
  root: HTMLElement,
  ctx: AppContext,
  username: string,
): Promise<void> {
  syncProfileDraftFromDom(root, ctx);
  ctx.state = { ...ctx.state, profile: { ...ctx.state.profile, githubUsername: username } };
  ctx.runtime = { ...ctx.runtime, githubPanel: { status: 'loading' }, profileErrors: {} };
  ctx.render(false);
  const result = await lookupGitHubProfile(username);
  if (result.ok) {
    ctx.state = { ...ctx.state, evidence: result.evidence, evidenceRecorded: false };
    ctx.persist();
    ctx.runtime = { ...ctx.runtime, githubPanel: { status: 'idle' } };
    showToast(
      ctx,
      'success',
      `Loaded ${String(result.evidence.originalRepoCount)} public repos for @${result.evidence.username}.`,
    );
  } else {
    ctx.runtime = {
      ...ctx.runtime,
      githubPanel: { status: 'error', kind: result.kind, message: result.message },
    };
  }
  ctx.render(false);
}

/** Archives the current week into history and advances to the next week. */
function advanceToNextWeek(
  ctx: AppContext,
  nextLoadFactor: number,
  learnOnly: boolean,
  note: string,
  completionRatio: number,
): void {
  const current = ctx.state.currentWeek;
  const history = current
    ? [
        ...ctx.state.history,
        {
          weekNumber: current.weekNumber,
          weekStart: current.weekStart,
          weekEnd: current.weekEnd,
          percent: planCompletion(current.tasks).percent,
          loadFactor: current.loadFactor,
          note,
        },
      ]
    : ctx.state.history;
  ctx.state = {
    ...ctx.state,
    loadFactor: nextLoadFactor,
    learnOnly,
    previousCompletionRatio: completionRatio,
    history,
  };
  ctx.persist();
  void ensureAndPolishWeek(ctx, true);
}

/** Handles weekly check-in submission using `src/core/reroute.ts`. */
function handleCheckInSubmit(ctx: AppContext, values: CheckInSubmitPayload): void {
  const currentRole = getRole(ROLES, ctx.state.profile.targetRole);
  const stats = ctx.state.currentWeek ? planCompletion(ctx.state.currentWeek.tasks) : { ratio: 0 };
  const targetRole =
    values.newInterest && VALID_ROLES.has(values.interestRole)
      ? (values.interestRole as RoleId)
      : null;
  const decision = evaluateCheckIn({
    currentLoadFactor: ctx.state.loadFactor,
    completionRatio: stats.ratio,
    previousCompletionRatio: ctx.state.previousCompletionRatio,
    examsThisWeek: values.exams,
    newInterestRoleId: targetRole,
    currentRole,
    roles: ROLES,
    evidence: ctx.state.evidence,
    selfRatings: ctx.state.profile.selfRatings,
  });
  ctx.state = {
    ...ctx.state,
    checkInDraft: {
      exams: values.exams,
      newInterest: values.newInterest,
      interestRole: VALID_ROLES.has(values.interestRole)
        ? (values.interestRole as RoleId)
        : defaultAlternateRole(ctx.state.profile.targetRole),
    },
    lastReroute: decision,
  };
  if (decision.roleSwitch !== null) {
    showToast(ctx, 'info', 'Review the role-switch proposal and approve or decline.');
    ctx.render(false);
    return;
  }
  advanceToNextWeek(ctx, decision.nextLoadFactor, decision.learnOnly, decision.reason, stats.ratio);
  showToast(ctx, 'success', 'Check-in applied to next week’s plan.');
  ctx.render(false);
}

/** Handles explicit approval or decline of a proposed role switch. */
function handleRoleSwitchDecision(ctx: AppContext, decision: 'approved' | 'declined'): void {
  const reroute = ctx.state.lastReroute;
  if (!reroute?.roleSwitch) return;
  const approved = decision === 'approved';
  const resolved = resolveRoleSwitch(reroute.roleSwitch, approved);
  const stats = ctx.state.currentWeek ? planCompletion(ctx.state.currentWeek.tasks) : { ratio: 0 };
  if (approved) {
    const newRole = getRole(ROLES, resolved.toRoleId);
    ctx.state = {
      ...ctx.state,
      profile: { ...ctx.state.profile, targetRole: resolved.toRoleId },
      selectedProjectId: newRole.projects[0]?.id ?? null,
      projects: null,
      projectsSource: null,
      checkInDraft: {
        ...ctx.state.checkInDraft,
        newInterest: false,
        interestRole: defaultAlternateRole(resolved.toRoleId),
      },
      lastReroute: { ...reroute, roleSwitch: resolved },
    };
    ctx.runtime = resetAiRuntime(ctx.runtime);
    advanceToNextWeek(
      ctx,
      reroute.nextLoadFactor,
      reroute.learnOnly,
      `Switched target role to ${resolved.toRoleTitle}.`,
      stats.ratio,
    );
    showToast(ctx, 'success', `Switched target role to ${resolved.toRoleTitle}.`);
  } else {
    ctx.state = { ...ctx.state, lastReroute: { ...reroute, roleSwitch: resolved } };
    advanceToNextWeek(ctx, reroute.nextLoadFactor, reroute.learnOnly, reroute.reason, stats.ratio);
    showToast(ctx, 'info', `Keeping ${resolved.fromRoleTitle}.`);
  }
  ctx.render(false);
}

/** Opens a hidden file input to import a previously exported NextMove JSON state file. */
function triggerStateImport(ctx: AppContext): void {
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = 'application/json,.json';
  picker.addEventListener('change', () => {
    const file = picker.files?.[0];
    if (!file) return;
    void file.text().then((raw) => {
      const parsed = importStateJson(raw);
      if (!parsed.ok) {
        showToast(ctx, 'error', parsed.error);
        ctx.render(false);
        return;
      }
      ctx.state = parsed.state;
      ctx.runtime = resetAiRuntime(ctx.runtime);
      applyTheme(ctx.state.theme);
      ctx.persist();
      showToast(ctx, 'success', 'Imported your saved NextMove state.');
      ctx.render(true);
      enterStep(ctx, ctx.state.step);
    });
  });
  picker.click();
}

/** Validates and commits a submitted profile form, unlocking downstream steps. */
function submitProfile(
  ctx: AppContext,
  values: Extract<UiAction, { type: 'submit-profile' }>['values'],
): void {
  const checked = validateProfileSubmit(values);
  if (!checked.ok) {
    ctx.runtime = { ...ctx.runtime, profileErrors: checked.errors };
    ctx.render(false);
    return;
  }
  const stage: EducationStage = VALID_STAGES.has(values.stage)
    ? (values.stage as EducationStage)
    : ctx.state.stage;
  const roleChanged = checked.draft.targetRole !== ctx.state.profile.targetRole;
  ctx.state = {
    ...ctx.state,
    stage,
    profileReady: true,
    profile: checked.draft,
    ...(roleChanged
      ? {
          selectedProjectId: null,
          projects: null,
          projectsSource: null,
          currentWeek: null,
          checkInDraft: {
            ...ctx.state.checkInDraft,
            interestRole: defaultAlternateRole(checked.draft.targetRole),
          },
        }
      : {}),
  };
  ctx.runtime = { ...resetAiRuntime(ctx.runtime), profileErrors: {} };
  navigateTo(ctx, stage === 'college' ? 'gap' : 'discover');
}

/** Handles submitting the 10-question Class 10 / Intermediate discovery check. */
function handleAssessmentSubmit(ctx: AppContext, values: AssessmentSubmitPayload): void {
  const budget: BudgetLevel = VALID_BUDGETS.has(values.budget)
    ? (values.budget as BudgetLevel)
    : ctx.state.streamConstraints.budget;
  ctx.state = {
    ...ctx.state,
    assessmentAnswers: values.answers,
    streamConstraints: {
      budget,
      maxYearsToEarn: values.maxYearsToEarn,
      willingToRelocate: values.willingToRelocate,
    },
  };
  ctx.persist();
  void loadStreamExplanations(ctx);
}

/** Records a chosen post-Class-10 stream, links its primary role, and advances to Skill gap. */
function handleSelectStream(ctx: AppContext, streamId: string): void {
  const stream = getStream(STREAMS, streamId);
  const linkedRole = stream.linkedRoleIds[0] ?? ctx.state.profile.targetRole;
  ctx.state = {
    ...ctx.state,
    profileReady: true,
    chosenStreamId: stream.id,
    profile: { ...ctx.state.profile, targetRole: linkedRole },
    selectedProjectId: null,
    projects: null,
    projectsSource: null,
    currentWeek: null,
    checkInDraft: {
      ...ctx.state.checkInDraft,
      interestRole: defaultAlternateRole(linkedRole),
    },
  };
  ctx.runtime = resetAiRuntime(ctx.runtime);
  showToast(
    ctx,
    'success',
    `Selected ${stream.name} and linked ${getRole(ROLES, linkedRole).title}.`,
  );
  navigateTo(ctx, 'gap');
}

/** Handles profile-form submit and GitHub bypass actions. */
function handleProfileAction(root: HTMLElement, ctx: AppContext, action: UiAction): boolean {
  if (action.type === 'fetch-github') {
    void handleGitHubLookup(root, ctx, action.username);
    return true;
  }
  if (action.type === 'continue-without-github') {
    syncProfileDraftFromDom(root, ctx);
    ctx.state = {
      ...ctx.state,
      evidence: null,
      evidenceRecorded: false,
      profile: { ...ctx.state.profile, githubUsername: '' },
    };
    ctx.runtime = { ...ctx.runtime, githubPanel: { status: 'idle' } };
    ctx.persist();
    showToast(ctx, 'info', 'Continuing without GitHub. You can still rate your skills below.');
    ctx.render(false);
    return true;
  }
  if (action.type === 'submit-profile') {
    submitProfile(ctx, action.values);
    return true;
  }
  if (action.type === 'submit-assessment') {
    handleAssessmentSubmit(ctx, action.values);
    return true;
  }
  if (action.type === 'select-stream') {
    handleSelectStream(ctx, action.streamId);
    return true;
  }
  if (action.type === 'retry-stream-explanations') {
    void loadStreamExplanations(ctx, true);
    return true;
  }
  return false;
}

/** Selects a portfolio project and rebuilds the active weekly plan around it. */
function selectProject(ctx: AppContext, projectId: string): void {
  const nextState = { ...ctx.state, selectedProjectId: projectId };
  ctx.state = {
    ...nextState,
    currentWeek: buildPlanForState(
      nextState,
      ctx.runtime,
      ctx.state.currentWeek?.weekNumber ?? 1,
      ctx.state.currentWeek?.weekStart ?? ctx.runtime.todayIso,
    ),
    weekWordingSource: 'fallback',
  };
  ctx.runtime = { ...ctx.runtime, weekPolishedKey: null };
  ctx.persist();
  showToast(ctx, 'success', 'Project added to your weekly plan.');
  ctx.render(false);
}

/** Handles opportunity radar filters and live search triggers. */
function handleOpportunityAction(ctx: AppContext, action: UiAction): boolean {
  if (action.type === 'toggle-opportunity-type') {
    ctx.state = {
      ...ctx.state,
      opportunityFilters: {
        ...ctx.state.opportunityFilters,
        types: toggleOppType(ctx.state.opportunityFilters.types, action.value),
      },
    };
    ctx.persist();
    ctx.render(false);
    return true;
  }
  if (action.type === 'toggle-eligible-only') {
    ctx.state = {
      ...ctx.state,
      opportunityFilters: { ...ctx.state.opportunityFilters, eligibleOnly: action.checked },
    };
    ctx.persist();
    ctx.render(false);
    return true;
  }
  if (action.type === 'find-live-opportunities') {
    void loadLiveSearch(ctx);
    return true;
  }
  return false;
}

/** Handles project, opportunity and profile-polish actions. */
function handleDiscoveryAction(ctx: AppContext, action: UiAction): boolean {
  if (action.type === 'select-project') {
    selectProject(ctx, action.projectId);
    return true;
  }
  if (action.type === 'retry-gap-explanations') {
    void loadGapExplanations(ctx, true);
    return true;
  }
  if (action.type === 'retry-projects') {
    void loadProjectIdeas(ctx, true);
    return true;
  }
  if (action.type === 'copy-suggestion') {
    if ('clipboard' in navigator) {
      void navigator.clipboard.writeText(action.text).catch(() => undefined);
    }
    showToast(ctx, 'success', `Copied ${action.kind.replace('-', ' ')} to clipboard.`);
    ctx.render(false);
    return true;
  }
  if (action.type === 'retry-polish') {
    void loadPolishSuggestions(ctx, true);
    return true;
  }
  return handleOpportunityAction(ctx, action);
}

/** Handles weekly plan, check-in, calendar download and state export/import actions. */
function handleWeekAndStateAction(ctx: AppContext, action: UiAction): void {
  if (action.type === 'toggle-task' && ctx.state.currentWeek) {
    ctx.state = {
      ...ctx.state,
      currentWeek: {
        ...ctx.state.currentWeek,
        tasks: ctx.state.currentWeek.tasks.map((t) =>
          t.id === action.taskId ? { ...t, done: action.done } : t,
        ),
      },
    };
    ctx.persist();
    ctx.render(false);
  } else if (action.type === 'download-ics' && ctx.state.currentWeek) {
    const ics = exportWeeklyPlanToIcs(ctx.state.currentWeek, { now: new Date() });
    downloadTextFile(
      `nextmove-week-${String(ctx.state.currentWeek.weekNumber)}.ics`,
      ics,
      'text/calendar;charset=utf-8',
    );
    showToast(ctx, 'success', 'Downloaded your week calendar (.ics).');
    ctx.render(false);
  } else if (action.type === 'submit-checkin') {
    handleCheckInSubmit(ctx, action.values);
  } else if (action.type === 'decide-role-switch') {
    handleRoleSwitchDecision(ctx, action.decision);
  } else if (action.type === 'export-state') {
    downloadTextFile('nextmove-state.json', exportStateJson(ctx.state), 'application/json');
    showToast(ctx, 'success', 'Exported your NextMove state as JSON.');
    ctx.render(false);
  } else if (action.type === 'import-state') {
    triggerStateImport(ctx);
  }
}

/** Handles profile, project, opportunity, polish and state-export actions. */
function handleFeatureAction(root: HTMLElement, ctx: AppContext, action: UiAction): void {
  if (handleProfileAction(root, ctx, action)) return;
  if (handleDiscoveryAction(ctx, action)) return;
  handleWeekAndStateAction(ctx, action);
}

/** Dispatches top-level navigation, theme, demo and feature actions. */
function dispatchAction(root: HTMLElement, ctx: AppContext, action: UiAction): void {
  if (action.type === 'navigate') {
    navigateTo(ctx, action.step);
    return;
  }
  if (action.type === 'try-demo') {
    ctx.state = createDemoState(ctx.state.theme);
    ctx.runtime = {
      ...resetAiRuntime(ctx.runtime),
      profileErrors: {},
      githubPanel: { status: 'idle' },
    };
    showToast(ctx, 'info', 'Loaded Riya’s recorded demo profile (zero GitHub calls needed).');
    navigateTo(ctx, 'gap');
    return;
  }
  if (action.type === 'start-fresh') {
    navigateTo(ctx, 'profile');
    return;
  }
  if (action.type === 'cycle-theme') {
    ctx.state = { ...ctx.state, theme: NEXT_THEME[ctx.state.theme] };
    applyTheme(ctx.state.theme);
    ctx.persist();
    ctx.render(false);
    return;
  }
  if (action.type === 'dismiss-toast') {
    (ctx as Partial<ControllerContext>).toastTimer?.cancel();
    ctx.runtime = { ...ctx.runtime, toast: null };
    ctx.render(false);
    return;
  }
  handleFeatureAction(root, ctx, action);
}

/** Wires delegated hover and keyboard-focus pause/resume listeners for active toasts. */
function bindToastPauseListeners(root: HTMLElement, timer: ToastTimerController): () => void {
  const sync = (): void => {
    const active = root.querySelector('.toast:hover, .toast:focus-within') !== null;
    if (active) timer.pause();
    else timer.resume();
  };
  root.addEventListener('mouseover', sync);
  root.addEventListener('mouseout', sync);
  root.addEventListener('focusin', sync);
  root.addEventListener('focusout', sync);
  return () => {
    root.removeEventListener('mouseover', sync);
    root.removeEventListener('mouseout', sync);
    root.removeEventListener('focusin', sync);
    root.removeEventListener('focusout', sync);
  };
}

/** Mounts the rendered shell and restores focus cleanly after re-renders. */
function renderAppRoot(root: HTMLElement, ctx: AppContext, moveFocus: boolean): void {
  const activeId = document.activeElement instanceof HTMLElement ? document.activeElement.id : '';
  mount(
    root,
    renderShell(
      buildShellVM(ctx.state, ctx.runtime),
      renderScreen(buildScreenVM(ctx.state, ctx.runtime)),
    ),
  );
  if (moveFocus) focusStepHeading(root);
  else if (activeId) document.getElementById(activeId)?.focus({ preventScroll: true });
}

/** Creates the controller context bound to `root`. */
function createAppContext(root: HTMLElement): ControllerContext {
  let aiTracker = createAiStatusTracker();
  const toastTimer = createToastTimer({
    prefersReducedMotion: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    onBeginExit: (id) => {
      root.querySelector(`.toast[data-toast-id="${id}"]`)?.classList.add('toast--leaving');
    },
    onDismiss: (id) => {
      if (ctx.runtime.toast?.id !== id) return;
      ctx.runtime = { ...ctx.runtime, toast: null };
      ctx.render(false);
    },
  });
  const ctx: ControllerContext = {
    state: loadPersistedState(),
    runtime: createRuntime(todayIsoDate()),
    toastTimer,
    render: (moveFocus) => {
      renderAppRoot(root, ctx, moveFocus);
    },
    persist: () => {
      savePersistedState(ctx.state);
    },
    setAiFromSource: (source) => {
      aiTracker = applyApiResultSource(aiTracker, source);
      ctx.runtime = { ...ctx.runtime, aiMode: aiTracker.badgeMode };
    },
    applyHealth: (mode) => {
      aiTracker = applyHealthCheck(aiTracker, mode);
      ctx.runtime = { ...ctx.runtime, aiMode: aiTracker.badgeMode };
    },
  };
  return ctx;
}

/** Mounts the real NextMove application into `root` and returns a cleanup callback. */
export function mountApp(root: HTMLElement): () => void {
  const ctx = createAppContext(root);
  applyTheme(ctx.state.theme);
  ctx.render(false);
  enterStep(ctx, ctx.state.step);

  void checkAiHealth().then((mode) => {
    ctx.applyHealth(mode);
    ctx.render(false);
  });

  const onProfileChoiceChange = (event: Event): void => {
    if (
      event.target instanceof HTMLInputElement &&
      ((event.target.name === 'targetRole' && VALID_ROLES.has(event.target.value)) ||
        (event.target.name === 'stage' && VALID_STAGES.has(event.target.value)))
    ) {
      syncProfileDraftFromDom(root, ctx);
      ctx.render(false);
    }
  };
  root.addEventListener('change', onProfileChoiceChange);
  const unbindToast = bindToastPauseListeners(root, ctx.toastTimer);
  const unbind = bindActions(root, (action) => {
    dispatchAction(root, ctx, action);
  });
  return () => {
    ctx.toastTimer.cancel();
    unbindToast();
    root.removeEventListener('change', onProfileChoiceChange);
    unbind();
  };
}
