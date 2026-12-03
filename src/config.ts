/**
 * @module config
 * Every tunable constant in NextMove lives here, so that rules stay auditable
 * and no other module contains magic numbers.
 */

/** Product name shown in the UI and calendar exports. */
export const APP_NAME = 'NextMove';

/** Versioned localStorage key for all persisted state. */
export const STORAGE_KEY = 'nextmove.v1';

/** Milliseconds in one day, used for recency maths. */
export const MS_PER_DAY = 86_400_000;

/** Number of calendar months in a year. */
export const MONTHS_PER_YEAR = 12;

/** English month names, index 0 = January. */
export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** Minutes in one hour. */
export const MINUTES_PER_HOUR = 60;

/** Minutes in one day. */
export const MINUTES_PER_DAY = 1440;

/** The seven supported target roles (SPEC section 4). */
export const ROLE_IDS = [
  'backend',
  'frontend',
  'fullstack',
  'data-ml',
  'android',
  'cloud-devops',
  'cybersecurity',
] as const;

/** Interest tags a student can pick; opportunities and projects use the same vocabulary. */
export const INTEREST_TAGS = [
  'web',
  'apis',
  'mobile',
  'ai-ml',
  'data',
  'cloud',
  'devops',
  'security',
  'open-source',
  'competitive-programming',
  'hackathons',
  'ui-design',
  'blockchain',
  'social-impact',
  'research',
] as const;

/** Opportunity categories (SPEC section 4). */
export const OPPORTUNITY_TYPES = [
  'hackathon',
  'internship',
  'open-source',
  'fellowship',
  'competition',
  'scholarship',
] as const;

/** How confident the student says they are in a skill. */
export const SELF_RATINGS = ['none', 'learning', 'confident'] as const;

/** Special evidence signals a skill can use instead of language/topic matching. */
export const SKILL_SIGNALS = ['any-repo'] as const;

/** Student profile input limits (SPEC section 1, screen 1). */
export const STUDENT_LIMITS = {
  minYear: 1,
  maxYear: 4,
  minWeeklyHours: 2,
  maxWeeklyHours: 30,
  maxNameLength: 60,
  maxInterests: 8,
} as const;

/** Shape rules for the curated data files. */
export const DATA_RULES = {
  roleCount: ROLE_IDS.length,
  minSkillsPerRole: 6,
  maxSkillsPerRole: 12,
  minSkillWeight: 1,
  maxSkillWeight: 3,
  projectsPerRole: 3,
  milestonesPerProject: 4,
  minReadmeItems: 3,
  minOpportunities: 15,
  maxMilestoneHours: 40,
  maxTextLength: 400,
  roadmapHost: 'roadmap.sh',
} as const;

/** GitHub public REST API settings and evidence maths. */
export const GITHUB = {
  apiBase: 'https://api.github.com',
  reposPerPage: 100,
  /** Weight of a repo halves every this many days since its last push. */
  recencyHalfLifeDays: 180,
  /** GitHub usernames: 1-39 alphanumerics or single hyphens, not starting with a hyphen. */
  usernamePattern: /^[a-zA-Z\d](?:[a-zA-Z\d]|-(?=[a-zA-Z\d])){0,38}$/,
  maxTopicsPerRepo: 20,
  maxRepos: 100,
  maxEvidenceLabels: 3,
} as const;

/** HTTP status codes the GitHub client distinguishes. */
export const HTTP_STATUS = {
  notFound: 404,
  forbidden: 403,
  tooManyRequests: 429,
} as const;

/** Skill-gap rules (SPEC section 1, screen 2). */
export const GAP = {
  /** Summed recency weight of matching original repos needed for "strong". */
  strongEvidenceScore: 1.5,
  /** Readiness credit per status, multiplied by the skill weight. */
  statusCredit: { strong: 1, partial: 0.5, missing: 0 },
  topGapCount: 3,
  percent: 100,
} as const;

/** Rule-based ranking weights (SPEC sections 1 and 3). Each pair sums to 1. */
export const MATCH = {
  opportunityRoleWeight: 0.6,
  opportunityInterestWeight: 0.4,
  projectGapWeight: 0.7,
  projectInterestWeight: 0.3,
  ruleBlendWeight: 0.7,
  embeddingBlendWeight: 0.3,
  scorePrecision: 10_000,
} as const;

/** Weekly planner rules (SPEC section 1, screen 6). */
export const PLANNER = {
  minTasks: 3,
  maxTasks: 5,
  /** Budgets below the first value get 3 tasks, below the second 4, else 5. */
  taskCountHourThresholds: [4, 10],
  /** Category cycle used to mix learn, build and apply tasks. */
  slotOrder: ['learn', 'build', 'apply', 'learn', 'build'],
  /** Relative time weight of a task in each category. */
  categoryWeights: { learn: 1, build: 1.5, apply: 0.5 },
  maxApplyTasks: 1,
  minuteStep: 5,
  minTaskMinutes: 15,
  minWeekMinutes: 60,
  /** Share of weekly hours a project milestone is scaled to (one milestone per week). */
  projectBuildShare: 0.5,
  milestoneHourStep: 0.5,
} as const;

/** Weekly check-in re-route rules (SPEC section 1, screen 6). */
export const REROUTE = {
  lowCompletion: 0.4,
  lowCompletionFactor: 0.7,
  highCompletion: 0.9,
  highCompletionFactor: 1.2,
  examFactor: 0.5,
  minLoadFactor: 0.3,
  maxLoadFactor: 1.5,
  defaultLoadFactor: 1,
  factorPrecision: 100,
} as const;

/** RFC 5545 calendar export settings. */
export const ICS = {
  prodId: '-//NextMove//Weekly Plan//EN',
  calendarName: 'NextMove: this week',
  uidDomain: 'nextmove.app',
  maxLineOctets: 75,
  /** Day offsets from the week start (Monday) used for tasks, in order. */
  dayOffsets: [0, 1, 2, 3, 4, 5, 6],
  defaultStart: { hour: 18, minute: 0 },
  maxTextLength: 1000,
} as const;

/** Google Calendar event-template links (SPEC section 3). */
export const GOOGLE_CALENDAR = {
  baseUrl: 'https://calendar.google.com/calendar/render',
  maxDetailsLength: 1000,
  maxTitleLength: 120,
} as const;

/** Server-side API, Gemini, cache, rate-limit and sanitisation constants (SPEC sections 2, 3, 5, 7). */
export const API = {
  geminiApiVersion: 'v1beta',
  defaultModel: 'gemini-flash-lite-latest',
  defaultFallbackModel: 'gemini-flash-lite-latest',
  defaultEmbedModel: 'gemini-embedding-001',
  maxBodyBytes: 16 * 1024,
  rateLimitMaxRequests: 20,
  rateLimitWindowMs: 60_000,
  rateLimitMaxIps: 1000,
  geminiTimeoutMs: 10_000,
  retryDelayMs: 250,
  retryableStatuses: [429, 503],
  cacheTtlMs: 3_600_000,
  cacheMaxEntries: 200,
  maxLiveResults: 5,
  maxProjectsReturned: 3,
  maxExplainItems: 5,
  maxStreamExplainItems: 4,
  maxStreamExplainChars: 260,
  maxGitHubBioChars: 160,
  maxLinkedInHeadlineChars: 220,
  maxAboutChars: 600,
  maxStudentInputChars: 500,
  maxNoteChars: 300,
  maxLocationChars: 80,
  maxExplainChars: 260,
  maxTaskTitleChars: 120,
  maxTaskDetailChars: 320,
  maxSummaryChars: 280,
  maxLabelChars: 120,
  defaultLocation: 'India',
  temperature: 0.4,
  liveResultDisclaimer: 'Live search result, verify on the official site',
} as const;

/** Client-side UX notification timing and AI status badge hysteresis constants. */
export const UI_TIMING = {
  toastAutoDismissMs: 6000,
  toastExitMs: 200,
  aiFallbackStreakThreshold: 3,
} as const;

/** Six RIASEC interest/aptitude dimensions used in post-Class-10 discovery. */
export const RIASEC_DIMENSIONS = ['R', 'I', 'A', 'S', 'E', 'C'] as const;

/** Plain-language labels for each RIASEC dimension. */
export const RIASEC_LABELS = {
  R: 'Hands-on & practical (Realistic)',
  I: 'Analytical & investigative (Investigative)',
  A: 'Creative & expressive (Artistic)',
  S: 'Helping & collaborative (Social)',
  E: 'Leadership & initiative (Enterprising)',
  C: 'Structured & detail-oriented (Conventional)',
} as const;

/** Supported starting education stages in the full Class 10 -> first job journey. */
export const EDUCATION_STAGES = ['class10', 'intermediate', 'college'] as const;

/** Categories of post-Class-10 pathways in India (Telangana context first). */
export const STREAM_CATEGORIES = [
  'intermediate',
  'diploma',
  'iti',
  'vocational',
  'sports',
  'arts',
  'design',
  'defence',
] as const;

/** Budget sensitivity levels for post-Class-10 stream ranking. */
export const BUDGET_LEVELS = ['low', 'medium', 'flexible'] as const;

/** Assessment question bank rules (Phase 6). */
export const ASSESSMENT_RULES = {
  questionCount: 10,
  optionsPerQuestion: 4,
  minWeight: 0,
  maxWeight: 3,
  topDimensionsCount: 2,
} as const;

/** Stream ranking blend weights and constraint scoring constants. */
export const STREAM_RANKING = {
  cosineWeight: 0.75,
  constraintWeight: 0.25,
  budgetExact: 1,
  budgetOneStepOver: 0.5,
  budgetTwoStepsOver: 0.15,
  relocationMatch: 1,
  relocationMismatch: 0.35,
  earningYearPenalty: 0.2,
  minEarningScore: 0.1,
  highFitThreshold: 65,
  topStreamsForExplain: 4,
  minStreams: 10,
} as const;

/** Journey graph structural limits (Class 10 -> first job). */
export const JOURNEY_GRAPH = {
  minNodes: 80,
  maxNodes: 150,
  rootId: 'start-class10',
  rootLabel: 'Class 10 completed',
} as const;
