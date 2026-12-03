/**
 * @module ui/types
 * View-model types for every NextMove screen (SPEC section 1). View models are
 * display-ready: every number, date label, count and ranking in them has already
 * been decided by `src/core` and `src/data`. Views only format and render.
 */

/** The journey steps, in order (SPEC section 1 + Phase 6 Discover step). */
export type StepId =
  'landing' | 'profile' | 'discover' | 'gap' | 'projects' | 'opportunities' | 'polish' | 'week';

/** Where a step sits relative to the student's progress. */
export type StepState = 'done' | 'current' | 'upcoming' | 'locked';

/** Whether Gemini is reachable ("AI: live") or rules-only ("AI: offline fallback"). */
export type AiMode = 'checking' | 'live' | 'fallback';

/** Who produced a piece of language: Gemini or the deterministic fallback. */
export type ContentSource = 'ai' | 'fallback';

/** Colour theme preference; `system` follows prefers-color-scheme. */
export type ThemePreference = 'system' | 'light' | 'dark';

/** A rules-engine skill rating (SPEC section 1, screen 2). */
export type SkillStatus = 'strong' | 'partial' | 'missing';

/** Weekly task categories (SPEC section 1, screen 6). */
export type TaskCategory = 'learn' | 'build' | 'apply';

/** Visual tone of a chip or toast. */
export type Tone =
  'neutral' | 'primary' | 'accent' | 'strong' | 'partial' | 'missing' | 'learn' | 'build' | 'apply';

/** A link to an external, official resource. */
export interface LinkVM {
  readonly label: string;
  readonly href: string;
}

/** One option in a select, radio or checkbox group. */
export interface ChoiceVM {
  readonly value: string;
  readonly label: string;
  readonly description?: string;
}

/**
 * Async content that may be loading, ready (with its source) or failed.
 * Every AI-backed region on screen is one of these.
 */
export type Loadable<T> =
  | { readonly status: 'idle' }
  | { readonly status: 'loading'; readonly label: string }
  | {
      readonly status: 'ready';
      readonly data: T;
      readonly source: ContentSource;
      readonly notice?: string;
    }
  | { readonly status: 'error'; readonly message: string };

/** One entry in the stepper. */
export interface StepVM {
  readonly id: StepId;
  readonly label: string;
  readonly state: StepState;
}

/** A transient notification. */
export interface ToastVM {
  readonly id: string;
  readonly message: string;
  readonly tone: 'success' | 'info' | 'error';
}

/** Everything the app shell (header, stepper, footer, live regions) needs. */
export interface ShellVM {
  readonly steps: readonly StepVM[];
  readonly current: StepId;
  readonly ai: AiMode;
  readonly theme: ThemePreference;
  readonly toast: ToastVM | null;
}

/** Static "Just finished Class 10?" explainer (SPEC section 1). */
export interface StreamExplainerVM {
  readonly title: string;
  readonly intro: string;
  readonly streams: readonly { readonly name: string; readonly summary: string }[];
  readonly sources: readonly LinkVM[];
}

/** Screen 0: landing. */
export interface LandingVM {
  readonly pitch: string;
  readonly lead: string;
  readonly moves: readonly { readonly title: string; readonly body: string }[];
  readonly honesty: string;
  readonly demo: {
    readonly name: string;
    readonly summary: string;
    readonly quote: string;
  };
  readonly explainer: StreamExplainerVM;
}

/** Profile form fields that can carry a validation error. */
export type ProfileField =
  'name' | 'year' | 'weeklyHours' | 'targetRole' | 'interests' | 'githubUsername';

/** Current values of the profile form. */
export interface ProfileValuesVM {
  readonly stage: 'class10' | 'intermediate' | 'college';
  readonly name: string;
  readonly year: number | null;
  readonly weeklyHours: number | null;
  readonly targetRole: string;
  readonly interests: readonly string[];
  readonly githubUsername: string;
}

/** A role skill the student may self-rate. */
export interface SelfRatingVM {
  readonly skillId: string;
  readonly skillName: string;
  readonly rating: string;
}

/** Evidence profile summary built by `src/core/github.ts`. */
export interface EvidenceSummaryVM {
  readonly login: string;
  readonly profileUrl: string;
  readonly originalRepos: number;
  readonly readmeRepos: number;
  readonly totalStars: number;
  readonly lastPushLabel: string;
  readonly languages: readonly { readonly name: string; readonly shareLabel: string }[];
  readonly topics: readonly string[];
  readonly recorded: boolean;
}

/** GitHub lookup state on the profile screen. */
export type GitHubPanelVM =
  | { readonly status: 'idle' }
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly evidence: EvidenceSummaryVM }
  | {
      readonly status: 'error';
      readonly kind: 'not-found' | 'rate-limited' | 'network';
      readonly message: string;
    };

/** Screen 1: profile. */
export interface ProfileVM {
  readonly values: ProfileValuesVM;
  readonly stages: readonly ChoiceVM[];
  readonly years: readonly ChoiceVM[];
  readonly roles: readonly ChoiceVM[];
  readonly interests: readonly ChoiceVM[];
  readonly ratingScale: readonly ChoiceVM[];
  readonly selfRatings: readonly SelfRatingVM[];
  readonly limits: {
    readonly minHours: number;
    readonly maxHours: number;
    readonly maxName: number;
    readonly maxInterests: number;
  };
  readonly errors: Readonly<Partial<Record<ProfileField, string>>>;
  readonly github: GitHubPanelVM;
}

/** One rated skill row on the gap screen. */
export interface SkillRowVM {
  readonly id: string;
  readonly name: string;
  readonly weight: number;
  readonly status: SkillStatus;
  readonly evidence: string;
  readonly learn: readonly LinkVM[];
}

/** One of the top 3 gaps, with Gemini's "why this matters" line. */
export interface GapVM {
  readonly rank: number;
  readonly skill: SkillRowVM;
  readonly why: Loadable<string>;
}

/** Screen 2: skill gap. */
export interface SkillGapVM {
  readonly roleTitle: string;
  readonly readinessPercent: number;
  readonly readinessLabel: string;
  readonly counts: Readonly<Record<SkillStatus, number>>;
  readonly topGaps: readonly GapVM[];
  readonly skills: readonly SkillRowVM[];
}

/** One milestone of a project idea (hours already re-scaled by rules). */
export interface MilestoneVM {
  readonly title: string;
  readonly hours: number;
  readonly weekLabel: string;
}

/** One portfolio project idea. */
export interface ProjectCardVM {
  readonly id: string;
  readonly title: string;
  readonly pitch: string;
  readonly skills: readonly { readonly name: string; readonly closesGap: boolean }[];
  readonly milestones: readonly MilestoneVM[];
  readonly totalLabel: string;
  readonly recruiterSees: string;
  readonly readmeChecklist: readonly string[];
}

/** Screen 3: projects. */
export interface ProjectsVM {
  readonly roleTitle: string;
  readonly ideas: Loadable<readonly ProjectCardVM[]>;
  readonly selectedId: string | null;
}

/** One ranked opportunity from the curated radar. */
export interface OpportunityCardVM {
  readonly id: string;
  readonly name: string;
  readonly organiser: string;
  readonly typeLabel: string;
  readonly eligibility: string;
  readonly usualMonths: readonly number[];
  readonly usualMonthsLabel: string;
  readonly nextWindowLabel: string;
  readonly fitReasons: readonly string[];
  readonly url: string;
  readonly calendarUrl: string;
}

/** One grounded "Find live now" result with its source. */
export interface LiveResultVM {
  readonly title: string;
  readonly summary: string;
  readonly sourceUrl: string;
  readonly sourceLabel: string;
}

/** Radar filter state. */
export interface OpportunityFiltersVM {
  readonly types: readonly (ChoiceVM & { readonly checked: boolean })[];
  readonly eligibleOnly: boolean;
  readonly yearLabel: string;
}

/** Screen 4: opportunities. */
export interface OpportunitiesVM {
  readonly filters: OpportunityFiltersVM;
  readonly items: readonly OpportunityCardVM[];
  readonly totalCount: number;
  readonly currentMonth: number;
  readonly live: Loadable<readonly LiveResultVM[]>;
}

/** Which profile-polish suggestion a card holds (SPEC section 1, screen 5). */
export type SuggestionKind = 'github-bio' | 'linkedin-headline' | 'about';

/** One copyable profile suggestion. */
export interface SuggestionVM {
  readonly kind: SuggestionKind;
  readonly label: string;
  readonly text: string;
  readonly maxChars: number;
  readonly evidence: readonly string[];
}

/** Screen 5: profile polish. */
export interface PolishVM {
  readonly suggestions: Loadable<readonly SuggestionVM[]>;
}

/** One weekly task. Minutes and category come from the planner. */
export interface TaskVM {
  readonly id: string;
  readonly category: TaskCategory;
  readonly title: string;
  readonly detail: string;
  readonly minutes: number;
  readonly dayLabel: string;
  readonly done: boolean;
  readonly calendarUrl: string;
}

/** The current week's plan. */
export interface WeekPlanVM {
  readonly weekNumber: number;
  readonly rangeLabel: string;
  readonly budgetLabel: string;
  readonly loadFactor: number;
  readonly wording: ContentSource | 'loading';
  readonly tasks: readonly TaskVM[];
  readonly done: number;
  readonly percent: number;
}

/** The weekly check-in form. */
export interface CheckInVM {
  readonly exams: boolean;
  readonly newInterest: boolean;
  readonly interestRole: string;
  readonly roleOptions: readonly ChoiceVM[];
}

/** A proposed role switch the student must approve. */
export interface RoleSwitchVM {
  readonly fromRole: string;
  readonly toRole: string;
  readonly transferable: readonly string[];
  readonly newGaps: readonly string[];
  readonly decision: 'pending' | 'approved' | 'declined';
}

/** The re-route decision from `src/core/reroute.ts`. */
export interface RerouteVM {
  readonly kind: 'lighter' | 'steady' | 'stretch' | 'exams' | 'role-switch';
  readonly title: string;
  readonly reason: string;
  readonly factor: number;
  readonly nextWeekLabel: string;
  readonly roleSwitch: RoleSwitchVM | null;
}

/** One past or current week in the timeline. */
export interface WeekHistoryVM {
  readonly weekNumber: number;
  readonly rangeLabel: string;
  readonly percent: number;
  readonly loadFactor: number;
  readonly note: string;
  readonly current: boolean;
}

/** Screen 6: this week (the agent). */
export interface WeekVM {
  readonly plan: WeekPlanVM;
  readonly checkIn: CheckInVM;
  readonly reroute: RerouteVM | null;
  readonly history: readonly WeekHistoryVM[];
}

/** One interest + aptitude assessment question on the Discover screen. */
export interface AssessmentQuestionVM {
  readonly id: string;
  readonly prompt: string;
  readonly selectedOptionId: string;
  readonly options: readonly ChoiceVM[];
}

/** One ranked post-Class-10 stream card on the Discover screen. */
export interface StreamCardVM {
  readonly id: string;
  readonly name: string;
  readonly categoryLabel: string;
  readonly summary: string;
  readonly fitPercent: number;
  readonly durationLabel: string;
  readonly entranceExams: readonly string[];
  readonly tradeOffs: readonly string[];
  readonly reasons: readonly string[];
  readonly linkedRoleLabel: string | null;
  readonly sources: readonly LinkVM[];
  readonly why: Loadable<string>;
}

/** Screen 1b (Phase 6): post-Class-10 / Intermediate discovery step. */
export interface DiscoverVM {
  readonly stageLabel: string;
  readonly profileSummary: string;
  readonly journeySummary: string;
  readonly currentNodeLabel: string;
  readonly chosenPathLabels: readonly string[];
  readonly questions: readonly AssessmentQuestionVM[];
  readonly constraints: {
    readonly budget: string;
    readonly maxYearsToEarn: number;
    readonly willingToRelocate: boolean;
  };
  readonly budgetOptions: readonly ChoiceVM[];
  readonly earningOptions: readonly ChoiceVM[];
  readonly assessed: boolean;
  readonly streams: readonly StreamCardVM[];
  readonly chosenStreamId: string | null;
}

/** A screen to render: the step id plus its view model. */
export type ScreenVM =
  | { readonly step: 'landing'; readonly vm: LandingVM }
  | { readonly step: 'profile'; readonly vm: ProfileVM }
  | { readonly step: 'discover'; readonly vm: DiscoverVM }
  | { readonly step: 'gap'; readonly vm: SkillGapVM }
  | { readonly step: 'projects'; readonly vm: ProjectsVM }
  | { readonly step: 'opportunities'; readonly vm: OpportunitiesVM }
  | { readonly step: 'polish'; readonly vm: PolishVM }
  | { readonly step: 'week'; readonly vm: WeekVM };
