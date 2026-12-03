/**
 * @module app/view-models
 * Pure view-model mappers translating `AppState`, `src/core` rules results, and
 * async API states into display-ready `src/ui/types` view-models.
 */
import type { MatchResponse } from '../../api/match';
import { API, INTEREST_TAGS, MONTH_NAMES, OPPORTUNITY_TYPES, STUDENT_LIMITS } from '../config';
import { describeRiasecProfile, scoreAssessment } from '../core/assessment';
import { opportunityCalendarUrl, taskCalendarUrl } from '../core/calendar';
import { nextOccurrenceDate, parseIsoDate } from '../core/dates';
import { analyzeSkillGap, type SkillGapReport } from '../core/gap';
import type { EvidenceProfile } from '../core/github';
import { buildJourneyGraph } from '../core/journey';
import {
  formatUsualMonths,
  rankOpportunities,
  rankProjects,
  type OpportunityType,
  type RankedOpportunity,
} from '../core/match';
import { planCompletion, scaleProjectMilestones } from '../core/planner';
import { rankStreams } from '../core/streams';
import {
  ASSESSMENT_QUESTIONS,
  DEMO_STUDENT,
  getRole,
  OPPORTUNITIES,
  ROLES,
  STREAMS,
} from '../data/curated';
import type { EducationStage, InterestTag, Project, Role, StreamCategory } from '../data/schemas';
import { FULL_STEP_ORDER, STEP_META, STEP_ORDER } from '../ui/constants';
import type {
  AiMode,
  ChoiceVM,
  ContentSource,
  DiscoverVM,
  EvidenceSummaryVM,
  GapVM,
  GitHubPanelVM,
  LandingVM,
  LiveResultVM,
  Loadable,
  OpportunitiesVM,
  OpportunityCardVM,
  PolishVM,
  ProfileField,
  ProfileVM,
  ProjectCardVM,
  ProjectsVM,
  RerouteVM,
  ScreenVM,
  ShellVM,
  SkillGapVM,
  SkillRowVM,
  StepVM,
  SuggestionVM,
  ToastVM,
  WeekVM,
} from '../ui/types';
import type { AppState } from './state';

/** Non-persisted async UI state owned by the controller. */
export interface RuntimeViewState {
  readonly aiMode: AiMode;
  readonly toast: ToastVM | null;
  readonly profileErrors: Readonly<Partial<Record<ProfileField, string>>>;
  readonly githubPanel: GitHubPanelVM;
  readonly streamExplanations: Loadable<Readonly<Record<string, string>>>;
  readonly gapExplanations: Loadable<Readonly<Record<string, string>>>;
  readonly projectsLoadable: Loadable<readonly Project[]>;
  readonly matchBoost: MatchResponse | null;
  readonly liveOpportunities: Loadable<readonly LiveResultVM[]>;
  readonly polishSuggestions: Loadable<readonly SuggestionVM[]>;
  readonly weekLoading: boolean;
  readonly weekPolishedKey: string | null;
  readonly todayIso: string;
}

const SHORT_MONTHS = MONTH_NAMES.map((m) => m.slice(0, 3));
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const INTEREST_LABELS: Readonly<Record<InterestTag, string>> = {
  web: 'Web',
  apis: 'APIs',
  mobile: 'Mobile',
  'ai-ml': 'AI & ML',
  data: 'Data',
  cloud: 'Cloud',
  devops: 'DevOps',
  security: 'Security',
  'open-source': 'Open source',
  'competitive-programming': 'Competitive programming',
  hackathons: 'Hackathons',
  'ui-design': 'UI design',
  blockchain: 'Blockchain',
  'social-impact': 'Social impact',
  research: 'Research',
};

const OPP_TYPE_LABELS: Readonly<Record<OpportunityType, string>> = {
  hackathon: 'Hackathon',
  internship: 'Internship',
  'open-source': 'Open source',
  fellowship: 'Fellowship',
  competition: 'Competition',
  scholarship: 'Scholarship',
};

const STAGE_OPTIONS: readonly ChoiceVM[] = [
  { value: 'class10', label: 'Just finished Class 10' },
  { value: 'intermediate', label: 'Intermediate (11th / 12th)' },
  { value: 'college', label: 'Engineering College (B.Tech)' },
];

const STAGE_LABELS: Readonly<Record<EducationStage, string>> = {
  class10: 'Class 10 completed',
  intermediate: 'Intermediate (11th / 12th)',
  college: 'Engineering College',
};

const STREAM_CATEGORY_LABELS: Readonly<Record<StreamCategory, string>> = {
  intermediate: 'Intermediate',
  diploma: 'Polytechnic diploma',
  iti: 'ITI trade',
  vocational: 'Vocational',
  sports: 'Sports',
  arts: 'Arts & music',
  design: 'Design',
  defence: 'Defence',
};

const BUDGET_OPTIONS: readonly ChoiceVM[] = [
  { value: 'low', label: 'Keep costs low (public / govt)' },
  { value: 'medium', label: 'Moderate budget' },
  { value: 'flexible', label: 'Flexible budget' },
];

const EARNING_OPTIONS: readonly ChoiceVM[] = [
  { value: '2', label: '2 yrs (fastest earning)' },
  { value: '3', label: '3 yrs (diploma)' },
  { value: '5', label: '5 yrs (degree)' },
  { value: '7', label: '6–7+ yrs (long study OK)' },
];

const YEAR_OPTIONS: readonly ChoiceVM[] = [
  { value: '1', label: '1st year' },
  { value: '2', label: '2nd year' },
  { value: '3', label: '3rd year' },
  { value: '4', label: '4th year' },
];

const RATING_SCALE: readonly ChoiceVM[] = [
  { value: 'none', label: 'Not yet' },
  { value: 'learning', label: 'Learning' },
  { value: 'confident', label: 'Confident' },
];

/** Static Screen 0 (Landing) view-model including the honest Class 10 stream explainer. */
export const LANDING_VM: LandingVM = {
  pitch: 'Turn what you have built into your next clear move.',
  lead: 'NextMove reads your real GitHub evidence, maps the exact gap to your target engineering role, and plans one realistic week at a time.',
  moves: [
    {
      title: '1. Audit your real proof',
      body: 'Rules inspect your public repos and self-ratings to mark each skill Have, Partial or Missing.',
    },
    {
      title: '2. Build what closes the gap',
      body: 'Pick one portfolio project broken into 4 weekly milestones scaled to your real hours budget.',
    },
    {
      title: '3. Adapt every week',
      body: 'Check off tasks, set Google Calendar reminders, and let check-ins re-route around exams or new interests.',
    },
  ],
  honesty:
    'Not a chatbot, not a job portal, not a resume generator. You stay in control of every decision; rules decide every score and date.',
  demo: {
    name: `${DEMO_STUDENT.profile.name ?? 'Riya'} · ${DEMO_STUDENT.persona.degree}, ${DEMO_STUDENT.persona.city}`,
    summary: `Target: ${getRole(ROLES, DEMO_STUDENT.profile.targetRole).title} · ${String(DEMO_STUDENT.profile.weeklyHours)} hrs/week · 6 original repos (Python, C++, Flask, SQLite)`,
    quote: DEMO_STUDENT.persona.quote,
  },
  explainer: {
    title: 'Just finished Class 10?',
    intro:
      'Picking a stream after Class 10 does not lock your career forever, but knowing which undergraduate degrees require Maths or Science helps you keep options open.',
    streams: [
      {
        name: 'Science (PCM)',
        summary:
          'Required for B.Tech / B.E., B.Arch and most B.Sc Computer Science degrees; keeps engineering and research paths open.',
      },
      {
        name: 'Commerce + Maths',
        summary:
          'Opens economics, finance, business analytics, CA, statistics and management degrees without closing quantitative roles.',
      },
      {
        name: 'Humanities / Arts',
        summary:
          'Strong base for law, design, public policy, psychology, media and humanities degrees; pair with Informatics Practices or Maths if interested in tech.',
      },
    ],
    sources: [
      { label: 'NCERT Official Portal', href: 'https://ncert.nic.in/' },
      { label: 'AICTE Official Portal', href: 'https://www.aicte-india.org/' },
      { label: 'CBSE Academic Portal', href: 'https://cbseacademic.nic.in/' },
    ],
  },
};

/** Formats an ISO `YYYY-MM-DD` string as `7 Dec`. */
function formatShortDate(iso: string): string {
  const { month, day } = parseIsoDate(iso);
  return `${String(day)} ${SHORT_MONTHS[month - 1] ?? ''}`;
}

/** Formats an ISO date as a short weekday label (`Mon`..`Sun`). */
function weekdayLabel(iso: string): string {
  const { year, month, day } = parseIsoDate(iso);
  const idx = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return WEEKDAYS[idx] ?? 'Mon';
}

/** Returns the active step sequence for the student's education stage. */
export function stepsForStage(stage: EducationStage): readonly StepVM['id'][] {
  return stage === 'college' ? STEP_ORDER : FULL_STEP_ORDER;
}

/** Builds stepper items reflecting unlock progress and the active step. */
function buildSteps(state: AppState): readonly StepVM[] {
  const order = stepsForStage(state.stage);
  const currentIdx = order.indexOf(state.step);
  return order.map((id, index) => {
    const locked = !state.profileReady && id !== 'landing' && id !== 'profile' && id !== 'discover';
    return {
      id,
      label: STEP_META[id].label,
      state: locked
        ? 'locked'
        : index < currentIdx
          ? 'done'
          : index === currentIdx
            ? 'current'
            : 'upcoming',
    };
  });
}

/** Builds the shell view-model. */
export function buildShellVM(state: AppState, runtime: RuntimeViewState): ShellVM {
  return {
    steps: buildSteps(state),
    current: state.step,
    ai: runtime.aiMode,
    theme: state.theme,
    toast: runtime.toast,
  };
}

/** Formats a GitHub `EvidenceProfile` into the profile evidence card view-model. */
function toEvidenceSummaryVM(ev: EvidenceProfile, recorded: boolean): EvidenceSummaryVM {
  const pushLabel =
    ev.daysSinceLastPush === null
      ? 'No pushes recorded'
      : ev.daysSinceLastPush === 0
        ? 'Today'
        : `${String(ev.daysSinceLastPush)} days ago`;
  return {
    login: ev.username,
    profileUrl: ev.profileUrl,
    originalRepos: ev.originalRepoCount,
    readmeRepos: ev.readmeCount,
    totalStars: ev.totalStars,
    lastPushLabel: pushLabel,
    languages: ev.languages.slice(0, 5).map((l) => ({
      name: l.language,
      shareLabel: `${String(l.repoCount)} ${l.repoCount === 1 ? 'repo' : 'repos'}`,
    })),
    topics: ev.topics.slice(0, 8).map((t) => t.topic),
    recorded,
  };
}

/** Builds Screen 1 (Profile) view-model. */
export function buildProfileVM(state: AppState, runtime: RuntimeViewState): ProfileVM {
  const role = getRole(ROLES, state.profile.targetRole);
  const github: GitHubPanelVM =
    runtime.githubPanel.status !== 'idle'
      ? runtime.githubPanel
      : state.evidence
        ? { status: 'ready', evidence: toEvidenceSummaryVM(state.evidence, state.evidenceRecorded) }
        : { status: 'idle' };
  return {
    values: {
      stage: state.stage,
      name: state.profile.name,
      year: state.profile.year,
      weeklyHours: state.profile.weeklyHours,
      targetRole: state.profile.targetRole,
      interests: state.profile.interests,
      githubUsername: state.profile.githubUsername,
    },
    stages: STAGE_OPTIONS,
    years: YEAR_OPTIONS,
    roles: ROLES.map((r) => ({ value: r.id, label: r.title, description: r.summary })),
    interests: INTEREST_TAGS.map((tag) => ({ value: tag, label: INTEREST_LABELS[tag] })),
    ratingScale: RATING_SCALE,
    selfRatings: role.skills.map((skill) => ({
      skillId: skill.id,
      skillName: skill.name,
      rating: state.profile.selfRatings[skill.id] ?? 'none',
    })),
    limits: {
      minHours: STUDENT_LIMITS.minWeeklyHours,
      maxHours: STUDENT_LIMITS.maxWeeklyHours,
      maxName: STUDENT_LIMITS.maxNameLength,
      maxInterests: STUDENT_LIMITS.maxInterests,
    },
    errors: runtime.profileErrors,
    github,
  };
}

/** Computes the active skill-gap report from state. */
export function computeGapReport(state: AppState): SkillGapReport {
  const role = getRole(ROLES, state.profile.targetRole);
  return analyzeSkillGap(role, state.evidence, state.profile.selfRatings);
}

/** Builds a plain-language readiness summary sentence. */
function readinessSentence(report: SkillGapReport): string {
  if (report.topGaps.length === 0) {
    return `Your evidence already covers all core ${report.roleTitle} skills.`;
  }
  const names = report.topGaps.map((g) => g.skill.name).join(', ');
  return `Closing ${names} is the fastest way to raise your ${report.roleTitle} readiness.`;
}

/** Builds Screen 2 (Skill gap) view-model. */
export function buildSkillGapVM(state: AppState, runtime: RuntimeViewState): SkillGapVM {
  const report = computeGapReport(state);
  const toRow = (a: SkillGapReport['skills'][number]): SkillRowVM => ({
    id: a.skill.id,
    name: a.skill.name,
    weight: a.skill.weight,
    status: a.status,
    evidence: a.evidence,
    learn: a.skill.learn.map((l) => ({ label: l.title, href: l.url })),
  });
  const topGaps: GapVM[] = report.topGaps.map((gap, index) => {
    const exp = runtime.gapExplanations;
    const why: GapVM['why'] =
      exp.status === 'ready'
        ? {
            status: 'ready',
            source: exp.source,
            data:
              exp.data[gap.skill.id] ??
              `${gap.skill.name} is a priority skill for ${report.roleTitle} roles.`,
          }
        : exp;
    return { rank: index + 1, skill: toRow(gap), why };
  });
  return {
    roleTitle: report.roleTitle,
    readinessPercent: report.readinessPercent,
    readinessLabel: readinessSentence(report),
    counts: report.counts,
    topGaps,
    skills: report.skills.map(toRow),
  };
}

/** Formats a single `Project` into a `ProjectCardVM`. */
function toProjectCardVM(
  project: Project,
  role: Role,
  gapIds: ReadonlySet<string>,
  weeklyHours: number,
): ProjectCardVM {
  const skillNames = new Map(role.skills.map((s) => [s.id, s.name]));
  const scaled = scaleProjectMilestones(project.milestones, weeklyHours);
  const totalHours = scaled.reduce((sum, m) => sum + m.hours, 0);
  return {
    id: project.id,
    title: project.title,
    pitch: project.pitch,
    skills: project.skills.map((id) => ({
      name: skillNames.get(id) ?? id,
      closesGap: gapIds.has(id),
    })),
    milestones: scaled.map((m, idx) => ({
      title: m.title,
      hours: m.hours,
      weekLabel: `Week ${String(idx + 1)}`,
    })),
    totalLabel: `${String(totalHours)} h · ${String(scaled.length)} weeks`,
    recruiterSees: project.recruiterSees,
    readmeChecklist: project.readmeChecklist,
  };
}

/** Resolves the active projects list (AI/persisted or ranked curated fallback). */
export function resolveActiveProjects(
  state: AppState,
  runtime: RuntimeViewState,
): { readonly projects: readonly Project[]; readonly source: ContentSource } {
  if (runtime.projectsLoadable.status === 'ready') {
    return { projects: runtime.projectsLoadable.data, source: runtime.projectsLoadable.source };
  }
  if (state.projects && state.projects.length > 0) {
    return { projects: state.projects, source: state.projectsSource ?? 'fallback' };
  }
  const role = getRole(ROLES, state.profile.targetRole);
  const gap = computeGapReport(state);
  const ranked = rankProjects(role.projects, {
    gapSkillIds: gap.skills.filter((s) => s.status !== 'strong').map((s) => s.skill.id),
    topGapIds: gap.topGaps.map((g) => g.skill.id),
    interests: state.profile.interests,
  });
  return { projects: ranked.map((r) => r.project), source: 'fallback' };
}

/** Builds Screen 3 (Projects) view-model. */
export function buildProjectsVM(state: AppState, runtime: RuntimeViewState): ProjectsVM {
  const role = getRole(ROLES, state.profile.targetRole);
  const gap = computeGapReport(state);
  const gapIds = new Set(gap.skills.filter((s) => s.status !== 'strong').map((s) => s.skill.id));
  const hours = state.profile.weeklyHours ?? STUDENT_LIMITS.minWeeklyHours;
  const loadable = runtime.projectsLoadable;
  const ideas: ProjectsVM['ideas'] =
    loadable.status === 'loading' || loadable.status === 'error'
      ? loadable
      : (() => {
          const active = resolveActiveProjects(state, runtime);
          return {
            status: 'ready',
            source: active.source,
            data: active.projects.map((p) => toProjectCardVM(p, role, gapIds, hours)),
          };
        })();
  return { roleTitle: role.title, ideas, selectedId: state.selectedProjectId };
}

/** Converts one ranked opportunity into a display card. */
function toOpportunityCardVM(item: RankedOpportunity, todayIso: string): OpportunityCardVM {
  const nextIso = nextOccurrenceDate(item.opportunity.usualMonths, todayIso);
  const { year, month } = parseIsoDate(nextIso);
  return {
    id: item.opportunity.id,
    name: item.opportunity.name,
    organiser: item.opportunity.organiser,
    typeLabel: OPP_TYPE_LABELS[item.opportunity.type],
    eligibility: item.opportunity.eligibility,
    usualMonths: item.opportunity.usualMonths,
    usualMonthsLabel: formatUsualMonths(item.opportunity.usualMonths),
    nextWindowLabel: `Next window: ${SHORT_MONTHS[month - 1] ?? ''} ${String(year)}`,
    fitReasons: item.fitReasons,
    url: item.opportunity.url,
    calendarUrl: opportunityCalendarUrl(item.opportunity, todayIso),
  };
}

/** Builds Screen 4 (Opportunities radar + Find live now) view-model. */
export function buildOpportunitiesVM(state: AppState, runtime: RuntimeViewState): OpportunitiesVM {
  const year = state.profile.year ?? 2;
  const currentMonth = parseIsoDate(runtime.todayIso).month;
  const checkedTypes = new Set(state.opportunityFilters.types);
  let ranked = rankOpportunities(OPPORTUNITIES, {
    year,
    targetRole: state.profile.targetRole,
    interests: state.profile.interests,
    currentMonth,
    eligibleOnly: state.opportunityFilters.eligibleOnly,
    types: state.opportunityFilters.types,
  });
  if (runtime.matchBoost?.source === 'ai') {
    const order = new Map(runtime.matchBoost.opportunities.map((o, idx) => [o.id, idx]));
    ranked = [...ranked].sort(
      (a, b) => (order.get(a.opportunity.id) ?? 999) - (order.get(b.opportunity.id) ?? 999),
    );
  }
  const yearLabel =
    YEAR_OPTIONS.find((y) => y.value === String(year))?.label ?? `Year ${String(year)}`;
  return {
    filters: {
      types: OPPORTUNITY_TYPES.map((type) => ({
        value: type,
        label: OPP_TYPE_LABELS[type],
        checked: checkedTypes.has(type),
      })),
      eligibleOnly: state.opportunityFilters.eligibleOnly,
      yearLabel,
    },
    items: ranked.map((item) => toOpportunityCardVM(item, runtime.todayIso)),
    totalCount: OPPORTUNITIES.length,
    currentMonth,
    live: runtime.liveOpportunities,
  };
}

/** Builds Screen 5 (Profile polish) view-model. */
export function buildPolishVM(runtime: RuntimeViewState): PolishVM {
  return { suggestions: runtime.polishSuggestions };
}

/** Maps a stored re-route decision into `RerouteVM`. */
function toRerouteVM(state: AppState): RerouteVM | null {
  const reroute = state.lastReroute;
  if (!reroute) return null;
  const hours = state.profile.weeklyHours ?? 8;
  const nextHours = Math.max(1, Number((hours * reroute.nextLoadFactor).toFixed(1)));
  const titleByKind: Record<RerouteVM['kind'], string> = {
    lighter: 'Lighter recovery week planned',
    steady: 'Steady pace for next week',
    stretch: 'Stretch pace unlocked',
    exams: 'Exam week adjustment',
    'role-switch': reroute.roleSwitch
      ? `Role switch proposed: ${reroute.roleSwitch.fromRoleTitle} → ${reroute.roleSwitch.toRoleTitle}`
      : 'Role switch proposed',
  };
  return {
    kind: reroute.kind,
    title: titleByKind[reroute.kind],
    reason: reroute.reason,
    factor: reroute.nextLoadFactor,
    nextWeekLabel: `Next week: ${String(nextHours)} hrs/week${reroute.learnOnly ? ' (learn-only)' : ''}`,
    roleSwitch: reroute.roleSwitch
      ? {
          fromRole: reroute.roleSwitch.fromRoleTitle,
          toRole: reroute.roleSwitch.toRoleTitle,
          transferable: reroute.roleSwitch.transferableSkills.map((s) => s.name),
          newGaps: reroute.roleSwitch.newGaps.map((g) => g.skill.name),
          decision: reroute.roleSwitch.status,
        }
      : null,
  };
}

/** Builds the week plan summary card and task list view-model. */
function buildWeekPlanVM(state: AppState, runtime: RuntimeViewState): WeekVM['plan'] {
  const plan = state.currentWeek;
  if (!plan) {
    return {
      weekNumber: 1,
      rangeLabel: 'This week',
      budgetLabel: '0 h budget',
      loadFactor: state.loadFactor,
      wording: runtime.weekLoading ? 'loading' : 'fallback',
      tasks: [],
      done: 0,
      percent: 0,
    };
  }
  const stats = planCompletion(plan.tasks);
  const budgetHours = Number((plan.totalMinutes / 60).toFixed(1));
  return {
    weekNumber: plan.weekNumber,
    rangeLabel: `${formatShortDate(plan.weekStart)} – ${formatShortDate(plan.weekEnd)}`,
    budgetLabel: `${String(budgetHours)} h budget (${String(plan.totalMinutes)} min)`,
    loadFactor: plan.loadFactor,
    wording: runtime.weekLoading ? 'loading' : state.weekWordingSource,
    tasks: plan.tasks.map((task) => ({
      id: task.id,
      category: task.category,
      title: task.title,
      detail: task.detail,
      minutes: task.minutes,
      dayLabel: weekdayLabel(task.scheduledDate),
      done: task.done,
      calendarUrl: taskCalendarUrl(task),
    })),
    done: stats.done,
    percent: stats.percent,
  };
}

/** Builds Screen 6 (This week — the agent) view-model. */
export function buildWeekVM(state: AppState, runtime: RuntimeViewState): WeekVM {
  const plan = state.currentWeek;
  const planVm = buildWeekPlanVM(state, runtime);
  const currentEntry = plan
    ? [
        {
          weekNumber: plan.weekNumber,
          rangeLabel: `${formatShortDate(plan.weekStart)} – ${formatShortDate(plan.weekEnd)}`,
          percent: planVm.percent,
          loadFactor: plan.loadFactor,
          note: plan.learnOnly ? 'In progress (exam learn-only week).' : 'In progress.',
          current: true,
        },
      ]
    : [];
  const pastEntries = [...state.history].reverse().map((h) => ({
    weekNumber: h.weekNumber,
    rangeLabel: `${formatShortDate(h.weekStart)} – ${formatShortDate(h.weekEnd)}`,
    percent: h.percent,
    loadFactor: h.loadFactor,
    note: h.note,
    current: false,
  }));
  return {
    plan: planVm,
    checkIn: {
      exams: state.checkInDraft.exams,
      newInterest: state.checkInDraft.newInterest,
      interestRole: state.checkInDraft.interestRole,
      roleOptions: ROLES.filter((r) => r.id !== state.profile.targetRole).map((r) => ({
        value: r.id,
        label: r.title,
      })),
    },
    reroute: toRerouteVM(state),
    history: [...currentEntry, ...pastEntries],
  };
}

/** Maps one ranked stream into a display card view-model. */
function toStreamCardVM(
  item: ReturnType<typeof rankStreams>[number],
  exp: RuntimeViewState['streamExplanations'],
): DiscoverVM['streams'][number] {
  const firstRole = item.stream.linkedRoleIds[0];
  const why: DiscoverVM['streams'][number]['why'] =
    exp.status === 'ready' && exp.data[item.stream.id]
      ? { status: 'ready', source: exp.source, data: exp.data[item.stream.id] ?? '' }
      : exp.status === 'loading' || exp.status === 'error'
        ? exp
        : { status: 'idle' };
  return {
    id: item.stream.id,
    name: item.stream.name,
    categoryLabel: STREAM_CATEGORY_LABELS[item.stream.category],
    summary: item.stream.summary,
    fitPercent: item.fitPercent,
    durationLabel: `${String(item.stream.durationYears)} yrs · ~${String(item.stream.yearsToEarn)} yrs to earn`,
    entranceExams: item.stream.entranceExams,
    tradeOffs: item.stream.tradeOffs,
    reasons: item.reasons,
    linkedRoleLabel: firstRole ? getRole(ROLES, firstRole).title : null,
    sources: item.stream.sources.map((s) => ({ label: s.title, href: s.url })),
    why,
  };
}

/** Builds Screen 1b (Phase 6: Post-Class-10 / Intermediate Discover) view-model. */
export function buildDiscoverVM(state: AppState, runtime: RuntimeViewState): DiscoverVM {
  const profile = scoreAssessment(ASSESSMENT_QUESTIONS, state.assessmentAnswers);
  const ranked =
    profile.answeredCount > 0 ? rankStreams(STREAMS, profile, state.streamConstraints) : [];
  const graph = buildJourneyGraph({
    stage: state.stage,
    streams: STREAMS,
    rankedStreams: ranked,
    chosenStreamId: state.chosenStreamId,
    targetRole: state.profile.targetRole,
  });
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n.label]));
  return {
    stageLabel: STAGE_LABELS[state.stage],
    profileSummary: describeRiasecProfile(profile),
    journeySummary: `${String(graph.stats.totalNodes)} career nodes mapped across 12 post-Class-10 tracks`,
    currentNodeLabel: nodeById.get(graph.currentNodeId) ?? graph.currentNodeId,
    chosenPathLabels: graph.chosenPath.map((id) => nodeById.get(id) ?? id),
    questions: ASSESSMENT_QUESTIONS.map((q) => ({
      id: q.id,
      prompt: q.prompt,
      selectedOptionId: state.assessmentAnswers[q.id] ?? '',
      options: q.options.map((o) => ({ value: o.id, label: o.label })),
    })),
    constraints: state.streamConstraints,
    budgetOptions: BUDGET_OPTIONS,
    earningOptions: EARNING_OPTIONS,
    assessed: profile.answeredCount > 0,
    streams: ranked.slice(0, 6).map((item) => toStreamCardVM(item, runtime.streamExplanations)),
    chosenStreamId: state.chosenStreamId,
  };
}

/** Builds the `ScreenVM` for the active step. */
export function buildScreenVM(state: AppState, runtime: RuntimeViewState): ScreenVM {
  switch (state.step) {
    case 'landing':
      return { step: 'landing', vm: LANDING_VM };
    case 'profile':
      return { step: 'profile', vm: buildProfileVM(state, runtime) };
    case 'discover':
      return { step: 'discover', vm: buildDiscoverVM(state, runtime) };
    case 'gap':
      return { step: 'gap', vm: buildSkillGapVM(state, runtime) };
    case 'projects':
      return { step: 'projects', vm: buildProjectsVM(state, runtime) };
    case 'opportunities':
      return { step: 'opportunities', vm: buildOpportunitiesVM(state, runtime) };
    case 'polish':
      return { step: 'polish', vm: buildPolishVM(runtime) };
    case 'week':
      return { step: 'week', vm: buildWeekVM(state, runtime) };
  }
}

/** Builds the 3 `SuggestionVM` cards from `/api/profile` output and evidence chips. */
export function toPolishSuggestions(
  data: { readonly githubBio: string; readonly linkedinHeadline: string; readonly about: string },
  evidenceChips: readonly string[],
): SuggestionVM[] {
  return [
    {
      kind: 'github-bio',
      label: 'GitHub bio',
      text: data.githubBio,
      maxChars: API.maxGitHubBioChars,
      evidence: evidenceChips,
    },
    {
      kind: 'linkedin-headline',
      label: 'LinkedIn headline',
      text: data.linkedinHeadline,
      maxChars: API.maxLinkedInHeadlineChars,
      evidence: evidenceChips,
    },
    {
      kind: 'about',
      label: 'About paragraph',
      text: data.about,
      maxChars: API.maxAboutChars,
      evidence: evidenceChips,
    },
  ];
}
