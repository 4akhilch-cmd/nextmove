/**
 * @module app/loaders
 * Async loaders and domain helpers that connect `src/core` rules with `/api/*`
 * endpoints and update the app controller's runtime view state cleanly.
 */
import { INTEREST_TAGS, ROLE_IDS, SELF_RATINGS, STREAM_RANKING, STUDENT_LIMITS } from '../config';
import { scoreAssessment } from '../core/assessment';
import { addDays, parseIsoDate, startOfWeek } from '../core/dates';
import { isValidGitHubUsername } from '../core/github';
import { rankOpportunities, type OpportunityType } from '../core/match';
import { buildWeeklyPlan, type WeeklyPlan } from '../core/planner';
import { rankStreams } from '../core/streams';
import { ASSESSMENT_QUESTIONS, getRole, OPPORTUNITIES, ROLES, STREAMS } from '../data/curated';
import type { InterestTag, RoleId, SelfRating } from '../data/schemas';
import type { ProfileSubmitPayload } from '../ui/actions';
import type { ContentSource, ProfileField } from '../ui/types';
import {
  fetchBlendedMatch,
  fetchGapExplanations,
  fetchLiveOpportunities,
  fetchPolishedWeek,
  fetchProfilePolish,
  fetchProjectIdeas,
  fetchStreamExplanations,
} from './api-client';
import type { AppState, ProfileDraft } from './state';
import {
  computeGapReport,
  resolveActiveProjects,
  toPolishSuggestions,
  type RuntimeViewState,
} from './view-models';

/** Mutable controller context shared between action handlers and async loaders. */
export interface AppContext {
  state: AppState;
  runtime: RuntimeViewState;
  render: (moveFocus: boolean) => void;
  persist: () => void;
  setAiFromSource: (source: ContentSource) => void;
}

const VALID_ROLES = new Set<string>(ROLE_IDS);
const VALID_INTERESTS = new Set<string>(INTEREST_TAGS);
const VALID_RATINGS = new Set<string>(SELF_RATINGS);

/** Collects field validation errors for the profile form. */
function collectProfileErrors(values: ProfileSubmitPayload): Partial<Record<ProfileField, string>> {
  const errors: Partial<Record<ProfileField, string>> = {};
  if (values.name.length > STUDENT_LIMITS.maxNameLength) {
    errors.name = `Keep name under ${String(STUDENT_LIMITS.maxNameLength)} characters.`;
  }
  if (
    values.year === null ||
    values.year < STUDENT_LIMITS.minYear ||
    values.year > STUDENT_LIMITS.maxYear
  ) {
    errors.year = 'Choose your current year of study (1st to 4th year).';
  }
  if (
    values.weeklyHours === null ||
    values.weeklyHours < STUDENT_LIMITS.minWeeklyHours ||
    values.weeklyHours > STUDENT_LIMITS.maxWeeklyHours
  ) {
    errors.weeklyHours = `Enter between ${String(STUDENT_LIMITS.minWeeklyHours)} and ${String(STUDENT_LIMITS.maxWeeklyHours)} hours.`;
  }
  if (!VALID_ROLES.has(values.targetRole)) errors.targetRole = 'Pick a target engineering role.';
  const validInterests = values.interests.filter((t) => VALID_INTERESTS.has(t));
  if (validInterests.length > STUDENT_LIMITS.maxInterests) {
    errors.interests = `Pick at most ${String(STUDENT_LIMITS.maxInterests)} interests.`;
  }
  if (values.githubUsername && !isValidGitHubUsername(values.githubUsername)) {
    errors.githubUsername = 'Enter a valid GitHub username or leave it blank.';
  }
  return errors;
}

/** Validates profile form input and returns field-level errors or a clean draft. */
export function validateProfileSubmit(
  values: ProfileSubmitPayload,
):
  | { readonly ok: true; readonly draft: ProfileDraft }
  | { readonly ok: false; readonly errors: Readonly<Partial<Record<ProfileField, string>>> } {
  const errors = collectProfileErrors(values);
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const interests = values.interests.filter((t): t is InterestTag => VALID_INTERESTS.has(t));
  const ratings: Record<string, SelfRating> = {};
  for (const [k, v] of Object.entries(values.selfRatings)) {
    if (VALID_RATINGS.has(v)) ratings[k] = v as SelfRating;
  }
  return {
    ok: true,
    draft: {
      name: values.name,
      year: values.year,
      weeklyHours: values.weeklyHours,
      targetRole: values.targetRole as RoleId,
      interests,
      githubUsername: values.githubUsername,
      selfRatings: ratings,
    },
  };
}

/** Builds a deterministic `WeeklyPlan` from current state for a given week number and start date. */
export function buildPlanForState(
  state: AppState,
  runtime: RuntimeViewState,
  weekNumber: number,
  weekStartIso: string,
): WeeklyPlan {
  const role = getRole(ROLES, state.profile.targetRole);
  const gap = computeGapReport(state);
  const activeProjects = resolveActiveProjects(state, runtime).projects;
  const project =
    activeProjects.find((p) => p.id === state.selectedProjectId) ?? activeProjects[0] ?? null;
  const month = parseIsoDate(runtime.todayIso).month;
  const opps = rankOpportunities(OPPORTUNITIES, {
    year: state.profile.year ?? 2,
    targetRole: state.profile.targetRole,
    interests: state.profile.interests,
    currentMonth: month,
    eligibleOnly: true,
  });
  return buildWeeklyPlan({
    weekNumber,
    weekStart: startOfWeek(weekStartIso),
    weeklyHours: state.profile.weeklyHours ?? 8,
    loadFactor: state.loadFactor,
    learnOnly: state.learnOnly,
    role,
    topGaps: gap.topGaps,
    project,
    milestoneIndex: Math.max(0, (weekNumber - 1) % 4),
    opportunity: opps[0]?.opportunity ?? null,
  });
}

/** Maps top gaps into the `/api/explain` request item shape. */
function toExplainGapItems(state: AppState) {
  return computeGapReport(state).topGaps.map((g) => ({
    skillId: g.skill.id,
    skillName: g.skill.name,
    status: g.status === 'partial' ? ('partial' as const) : ('missing' as const),
    evidence: g.evidence,
  }));
}

/** Loads `/api/explain` for the student's top 3 skill gaps. */
export async function loadGapExplanations(ctx: AppContext, bypassCache = false): Promise<void> {
  const gaps = toExplainGapItems(ctx.state);
  if (gaps.length === 0) {
    ctx.runtime = {
      ...ctx.runtime,
      gapExplanations: { status: 'ready', source: 'fallback', data: {} },
    };
    ctx.render(false);
    return;
  }
  ctx.runtime = {
    ...ctx.runtime,
    gapExplanations: { status: 'loading', label: 'Explaining why your top gaps matter…' },
  };
  ctx.render(false);
  try {
    const res = await fetchGapExplanations(
      { roleId: ctx.state.profile.targetRole, gaps },
      bypassCache,
    );
    ctx.setAiFromSource(res.source);
    const data = Object.fromEntries(res.explanations.map((e) => [e.skillId, e.why]));
    ctx.runtime = {
      ...ctx.runtime,
      gapExplanations: { status: 'ready', source: res.source, data },
    };
  } catch {
    ctx.runtime = {
      ...ctx.runtime,
      gapExplanations: {
        status: 'error',
        message:
          'Could not reach the explanation service. Try again or continue with your skill map.',
      },
    };
  }
  ctx.render(false);
}

/** Builds the `/api/projects` request payload from current state. */
function buildProjectsPayload(state: AppState) {
  const gap = computeGapReport(state);
  return {
    roleId: state.profile.targetRole,
    topGapIds: gap.topGaps.map((g) => g.skill.id),
    gapSkillIds: gap.skills.filter((s) => s.status !== 'strong').map((s) => s.skill.id),
    interests: [...state.profile.interests],
    weeklyHours: state.profile.weeklyHours ?? 8,
  };
}

/** Loads `/api/projects` and persists the resulting 3 project ideas. */
export async function loadProjectIdeas(ctx: AppContext, bypassCache = false): Promise<void> {
  ctx.runtime = {
    ...ctx.runtime,
    projectsLoadable: { status: 'loading', label: 'Generating portfolio project ideas…' },
  };
  ctx.render(false);
  try {
    const res = await fetchProjectIdeas(buildProjectsPayload(ctx.state), bypassCache);
    ctx.setAiFromSource(res.source);
    const selectedId = res.projects.some((p) => p.id === ctx.state.selectedProjectId)
      ? ctx.state.selectedProjectId
      : (res.projects[0]?.id ?? null);
    ctx.state = {
      ...ctx.state,
      projects: res.projects,
      projectsSource: res.source,
      selectedProjectId: selectedId,
    };
    ctx.persist();
    ctx.runtime = {
      ...ctx.runtime,
      projectsLoadable: { status: 'ready', source: res.source, data: res.projects },
    };
  } catch {
    const fallback = resolveActiveProjects(ctx.state, ctx.runtime);
    ctx.runtime = {
      ...ctx.runtime,
      projectsLoadable: { status: 'ready', source: 'fallback', data: fallback.projects },
    };
  }
  ctx.render(false);
}

/** Loads `/api/match` embedding boost for opportunities in the background. */
export async function loadMatchBoost(ctx: AppContext): Promise<void> {
  const gap = computeGapReport(ctx.state);
  try {
    const res = await fetchBlendedMatch({
      roleId: ctx.state.profile.targetRole,
      year: ctx.state.profile.year ?? 2,
      currentMonth: parseIsoDate(ctx.runtime.todayIso).month,
      interests: [...ctx.state.profile.interests],
      repoTopics: ctx.state.evidence?.topics.slice(0, 15).map((t) => t.topic) ?? [],
      gapSkillIds: gap.skills.filter((s) => s.status !== 'strong').map((s) => s.skill.id),
      topGapIds: gap.topGaps.map((g) => g.skill.id),
      eligibleOnly: ctx.state.opportunityFilters.eligibleOnly,
    });
    ctx.setAiFromSource(res.source);
    ctx.runtime = { ...ctx.runtime, matchBoost: res };
    ctx.render(false);
  } catch {
    // Curated rule ranking is already visible; ignore match boost failures silently.
  }
}

/** Maps raw `/api/live` results into display-ready `LiveResultVM` items. */
function mapLiveResults(
  items: readonly { title: string; summary: string; sourceUrl: string; sourceLabel: string }[],
) {
  return items.map(({ title, summary, sourceUrl, sourceLabel }) => ({
    title,
    summary,
    sourceUrl,
    sourceLabel,
  }));
}

/** Runs `/api/live` Google Search grounded opportunity lookup. */
export async function loadLiveSearch(ctx: AppContext): Promise<void> {
  ctx.runtime = {
    ...ctx.runtime,
    liveOpportunities: {
      status: 'loading',
      label: 'Searching live opportunities with Google Search…',
    },
  };
  ctx.render(false);
  try {
    const res = await fetchLiveOpportunities({
      roleId: ctx.state.profile.targetRole,
      year: ctx.state.profile.year ?? 2,
      interests: [...ctx.state.profile.interests],
    });
    if (res.source === 'ai') ctx.setAiFromSource('ai');
    ctx.runtime = {
      ...ctx.runtime,
      liveOpportunities: {
        status: 'ready',
        source: res.source,
        ...(res.notice ? { notice: res.notice } : {}),
        data: mapLiveResults(res.results),
      },
    };
  } catch {
    ctx.runtime = {
      ...ctx.runtime,
      liveOpportunities: {
        status: 'error',
        message: 'Live search could not be reached. Use the curated radar above or try again.',
      },
    };
  }
  ctx.render(false);
}

/** Builds evidence chips shown under each profile polish card. */
function buildEvidenceChips(state: AppState, selectedProjectTitle: string | undefined): string[] {
  const chips: string[] = [];
  if (state.evidence) {
    chips.push(`${String(state.evidence.originalRepoCount)} original GitHub repos`);
    for (const lang of state.evidence.languages.slice(0, 2)) chips.push(lang.language);
  }
  if (selectedProjectTitle) chips.push(selectedProjectTitle);
  return chips.length > 0 ? chips : ['Target role & self-ratings'];
}

/** Builds the `/api/profile` request payload from current state. */
function buildPolishPayload(state: AppState, selectedTitle: string | undefined) {
  const gap = computeGapReport(state);
  return {
    roleId: state.profile.targetRole,
    year: state.profile.year ?? 2,
    ...(state.profile.name ? { name: state.profile.name } : {}),
    interests: [...state.profile.interests],
    evidenceSummary: {
      originalRepos: state.evidence?.originalRepoCount ?? 0,
      totalStars: state.evidence?.totalStars ?? 0,
      topLanguages: state.evidence?.languages.slice(0, 5).map((l) => l.language) ?? [],
      topTopics: state.evidence?.topics.slice(0, 10).map((t) => t.topic) ?? [],
      strongSkills: gap.skills.filter((s) => s.status === 'strong').map((s) => s.skill.name),
      ...(selectedTitle ? { selectedProjectTitle: selectedTitle } : {}),
    },
  };
}

/** Loads `/api/profile` evidence-grounded copy suggestions. */
export async function loadPolishSuggestions(ctx: AppContext, bypassCache = false): Promise<void> {
  const activeProjects = resolveActiveProjects(ctx.state, ctx.runtime).projects;
  const selected = activeProjects.find((p) => p.id === ctx.state.selectedProjectId);
  ctx.runtime = {
    ...ctx.runtime,
    polishSuggestions: { status: 'loading', label: 'Drafting evidence-based profile copy…' },
  };
  ctx.render(false);
  try {
    const res = await fetchProfilePolish(
      buildPolishPayload(ctx.state, selected?.title),
      bypassCache,
    );
    ctx.setAiFromSource(res.source);
    const chips = buildEvidenceChips(ctx.state, selected?.title);
    ctx.runtime = {
      ...ctx.runtime,
      polishSuggestions: {
        status: 'ready',
        source: res.source,
        data: toPolishSuggestions(res, chips),
      },
    };
  } catch {
    ctx.runtime = {
      ...ctx.runtime,
      polishSuggestions: {
        status: 'error',
        message: 'Could not reach the profile polish service. Try again in a moment.',
      },
    };
  }
  ctx.render(false);
}

/** Merges polished AI titles/details onto the active weekly plan without altering rules. */
function mergePolishedTasks(
  ctx: AppContext,
  weekNumber: number,
  source: ContentSource,
  rewritten: readonly { readonly id: string; readonly title: string; readonly detail: string }[],
): void {
  const latest = ctx.state.currentWeek;
  if (latest?.weekNumber !== weekNumber) return;
  const byId = new Map(rewritten.map((t) => [t.id, t]));
  ctx.state = {
    ...ctx.state,
    weekWordingSource: source,
    currentWeek: {
      ...latest,
      tasks: latest.tasks.map((task) => {
        const polished = byId.get(task.id);
        return polished ? { ...task, title: polished.title, detail: polished.detail } : task;
      }),
    },
  };
  ctx.persist();
}

/** Ensures a deterministic `WeeklyPlan` is present on `ctx.state`. */
function ensureWeekPlan(
  ctx: AppContext,
  forceRebuild: boolean,
  nextStartIso?: string,
): WeeklyPlan | null {
  if (!ctx.state.currentWeek || forceRebuild) {
    const prev = ctx.state.currentWeek;
    const nextNum = forceRebuild && prev ? prev.weekNumber + 1 : 1;
    const startIso =
      nextStartIso ?? (forceRebuild && prev ? addDays(prev.weekStart, 7) : ctx.runtime.todayIso);
    ctx.state = {
      ...ctx.state,
      currentWeek: buildPlanForState(ctx.state, ctx.runtime, nextNum, startIso),
      weekWordingSource: 'fallback',
    };
    ctx.persist();
  }
  return ctx.state.currentWeek;
}

/** Ensures a deterministic weekly plan exists and optionally polishes task wording via `/api/week`. */
export async function ensureAndPolishWeek(
  ctx: AppContext,
  forceRebuild = false,
  nextStartIso?: string,
): Promise<void> {
  const plan = ensureWeekPlan(ctx, forceRebuild, nextStartIso);
  if (!plan) return;
  ctx.runtime = { ...ctx.runtime, weekLoading: true };
  ctx.render(false);
  try {
    const tasks = plan.tasks.map(({ id, category, title, detail, minutes }) => ({
      id,
      category,
      title,
      detail,
      minutes,
    }));
    const res = await fetchPolishedWeek({
      roleId: ctx.state.profile.targetRole,
      weekNumber: plan.weekNumber,
      tasks,
    });
    ctx.setAiFromSource(res.source);
    mergePolishedTasks(ctx, plan.weekNumber, res.source, res.tasks);
  } catch {
    // Keep the deterministic task wording on network failure.
  }
  const activeKey = `${String(plan.weekNumber)}:${ctx.state.selectedProjectId ?? ''}:${ctx.state.profile.targetRole}`;
  ctx.runtime = { ...ctx.runtime, weekLoading: false, weekPolishedKey: activeKey };
  ctx.render(false);
}

function buildStreamExplainPayload(state: AppContext['state']) {
  const profile = scoreAssessment(ASSESSMENT_QUESTIONS, state.assessmentAnswers);
  if (profile.answeredCount === 0) return null;
  const topStreams = rankStreams(STREAMS, profile, state.streamConstraints).slice(
    0,
    STREAM_RANKING.topStreamsForExplain,
  );
  return {
    stage: state.stage,
    topDimensions: [...profile.topDimensions],
    constraints: state.streamConstraints,
    streams: topStreams.map((item) => ({
      streamId: item.stream.id,
      name: item.stream.name,
      fitPercent: item.fitPercent,
      reasons: [...item.reasons],
    })),
  };
}

/** Loads `/api/explain-stream` for the top ranked post-Class-10 stream options. */
export async function loadStreamExplanations(ctx: AppContext, bypassCache = false): Promise<void> {
  const payload = buildStreamExplainPayload(ctx.state);
  if (!payload) return;
  ctx.runtime = {
    ...ctx.runtime,
    streamExplanations: { status: 'loading', label: 'Explaining why your top pathways fit…' },
  };
  ctx.render(false);
  try {
    const res = await fetchStreamExplanations(payload, bypassCache);
    ctx.setAiFromSource(res.source);
    const data = Object.fromEntries(res.explanations.map((e) => [e.streamId, e.why]));
    ctx.runtime = {
      ...ctx.runtime,
      streamExplanations: { status: 'ready', source: res.source, data },
    };
  } catch {
    ctx.runtime = {
      ...ctx.runtime,
      streamExplanations: {
        status: 'error',
        message:
          'Could not reach the stream explanation service. Try again or review the rule fit above.',
      },
    };
  }
  ctx.render(false);
}

/** Toggles one opportunity type filter cleanly. */
export function toggleOppType(
  current: readonly OpportunityType[],
  value: string,
): OpportunityType[] {
  const valid = value as OpportunityType;
  return current.includes(valid) ? current.filter((t) => t !== valid) : [...current, valid];
}
