/**
 * @module app/state
 * Versioned client state persisted in `localStorage` (`nextmove.v1`) with
 * validated JSON export and import (SPEC section 1, screen 7).
 */
import {
  BUDGET_LEVELS,
  EDUCATION_STAGES,
  INTEREST_TAGS,
  OPPORTUNITY_TYPES,
  REROUTE,
  ROLE_IDS,
  SELF_RATINGS,
  STORAGE_KEY,
  STUDENT_LIMITS,
} from '../config';
import type { AssessmentAnswers } from '../core/assessment';
import { formatIsoDate } from '../core/dates';
import { buildEvidenceProfile, type EvidenceProfile } from '../core/github';
import type { OpportunityType } from '../core/match';
import type { WeeklyPlan } from '../core/planner';
import type { RerouteKind, RoleSwitchProposal } from '../core/reroute';
import { DEFAULT_STREAM_CONSTRAINTS, type StreamConstraints } from '../core/streams';
import { DEMO_STUDENT, getRole, ROLES } from '../data/curated';
import type {
  BudgetLevel,
  EducationStage,
  InterestTag,
  Project,
  RoleId,
  SelfRating,
} from '../data/schemas';
import { FULL_STEP_ORDER } from '../ui/constants';
import type { ContentSource, StepId, ThemePreference } from '../ui/types';

/** Editable profile fields stored in client state. */
export interface ProfileDraft {
  readonly name: string;
  readonly year: number | null;
  readonly weeklyHours: number | null;
  readonly targetRole: RoleId;
  readonly interests: readonly InterestTag[];
  readonly githubUsername: string;
  readonly selfRatings: Readonly<Record<string, SelfRating>>;
}

/** Opportunity radar filter state. */
export interface OpportunityFilterState {
  readonly types: readonly OpportunityType[];
  readonly eligibleOnly: boolean;
}

/** One completed or active week recorded in the history timeline. */
export interface WeekHistoryEntry {
  readonly weekNumber: number;
  readonly weekStart: string;
  readonly weekEnd: string;
  readonly percent: number;
  readonly loadFactor: number;
  readonly note: string;
}

/** Persisted summary of the latest check-in re-route decision. */
export interface StoredReroute {
  readonly kind: RerouteKind;
  readonly reason: string;
  readonly nextLoadFactor: number;
  readonly learnOnly: boolean;
  readonly roleSwitch: RoleSwitchProposal | null;
}

/** Complete persisted application state (schema version 1). */
export interface AppState {
  readonly version: 1;
  readonly stage: EducationStage;
  readonly step: StepId;
  readonly theme: ThemePreference;
  readonly profileReady: boolean;
  readonly evidenceRecorded: boolean;
  readonly profile: ProfileDraft;
  readonly assessmentAnswers: AssessmentAnswers;
  readonly streamConstraints: StreamConstraints;
  readonly chosenStreamId: string | null;
  readonly evidence: EvidenceProfile | null;
  readonly selectedProjectId: string | null;
  readonly projects: readonly Project[] | null;
  readonly projectsSource: ContentSource | null;
  readonly opportunityFilters: OpportunityFilterState;
  readonly currentWeek: WeeklyPlan | null;
  readonly weekWordingSource: ContentSource;
  readonly loadFactor: number;
  readonly learnOnly: boolean;
  readonly previousCompletionRatio: number | null;
  readonly lastReroute: StoredReroute | null;
  readonly checkInDraft: {
    readonly exams: boolean;
    readonly newInterest: boolean;
    readonly interestRole: RoleId;
  };
  readonly history: readonly WeekHistoryEntry[];
}

const VALID_STEPS = new Set<string>(FULL_STEP_ORDER);
const VALID_STAGES = new Set<string>(EDUCATION_STAGES);
const VALID_BUDGETS = new Set<string>(BUDGET_LEVELS);
const VALID_THEMES = new Set<string>(['system', 'light', 'dark']);
const VALID_ROLES = new Set<string>(ROLE_IDS);
const VALID_INTERESTS = new Set<string>(INTEREST_TAGS);
const VALID_RATINGS = new Set<string>(SELF_RATINGS);
const VALID_OPP_TYPES = new Set<string>(OPPORTUNITY_TYPES);

/** True for non-null plain objects. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Validates the profile object inside imported or persisted state. */
function isValidProfile(raw: unknown): raw is ProfileDraft {
  if (!isRecord(raw)) return false;
  const { name, year, weeklyHours, targetRole, interests, githubUsername, selfRatings } = raw;
  if (typeof name !== 'string' || name.length > STUDENT_LIMITS.maxNameLength) return false;
  const validYear =
    year === null ||
    (typeof year === 'number' &&
      Number.isInteger(year) &&
      year >= STUDENT_LIMITS.minYear &&
      year <= STUDENT_LIMITS.maxYear);
  const validHours =
    weeklyHours === null ||
    (typeof weeklyHours === 'number' &&
      weeklyHours >= STUDENT_LIMITS.minWeeklyHours &&
      weeklyHours <= STUDENT_LIMITS.maxWeeklyHours);
  if (!validYear || !validHours) return false;
  if (typeof targetRole !== 'string' || !VALID_ROLES.has(targetRole)) return false;
  if (
    !Array.isArray(interests) ||
    interests.length > STUDENT_LIMITS.maxInterests ||
    !interests.every((t) => typeof t === 'string' && VALID_INTERESTS.has(t))
  ) {
    return false;
  }
  if (typeof githubUsername !== 'string' || githubUsername.length > 40) return false;
  if (!isRecord(selfRatings)) return false;
  return Object.values(selfRatings).every((v) => typeof v === 'string' && VALID_RATINGS.has(v));
}

/** Validates persisted opportunity filters and load bounds. */
function isValidMetadata(raw: Record<string, unknown>): boolean {
  const filters = raw['opportunityFilters'];
  if (!isRecord(filters) || typeof filters['eligibleOnly'] !== 'boolean') return false;
  const types = filters['types'];
  if (
    !Array.isArray(types) ||
    !types.every((t) => typeof t === 'string' && VALID_OPP_TYPES.has(t))
  ) {
    return false;
  }
  const loadFactor = raw['loadFactor'];
  const validLoad =
    typeof loadFactor === 'number' &&
    loadFactor >= REROUTE.minLoadFactor &&
    loadFactor <= REROUTE.maxLoadFactor;
  return (
    validLoad &&
    typeof raw['learnOnly'] === 'boolean' &&
    Array.isArray(raw['history']) &&
    isRecord(raw['checkInDraft'])
  );
}

/** Picks a default alternate role for the check-in role-switch dropdown. */
export function defaultAlternateRole(current: RoleId): RoleId {
  return current === 'fullstack' ? 'backend' : 'fullstack';
}

/** Returns today's local calendar date formatted as `YYYY-MM-DD`. */
export function todayIsoDate(now: Date = new Date()): string {
  return formatIsoDate({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  });
}

/** Creates a blank initial application state on the landing screen. */
export function createInitialState(): AppState {
  return {
    version: 1,
    stage: 'college',
    step: 'landing',
    theme: 'system',
    profileReady: false,
    evidenceRecorded: false,
    profile: {
      name: '',
      year: 2,
      weeklyHours: 8,
      targetRole: 'backend',
      interests: [],
      githubUsername: '',
      selfRatings: {},
    },
    assessmentAnswers: {},
    streamConstraints: DEFAULT_STREAM_CONSTRAINTS,
    chosenStreamId: null,
    evidence: null,
    selectedProjectId: null,
    projects: null,
    projectsSource: null,
    opportunityFilters: { types: [...OPPORTUNITY_TYPES], eligibleOnly: true },
    currentWeek: null,
    weekWordingSource: 'fallback',
    loadFactor: REROUTE.defaultLoadFactor,
    learnOnly: false,
    previousCompletionRatio: null,
    lastReroute: null,
    checkInDraft: { exams: false, newInterest: false, interestRole: 'fullstack' },
    history: [],
  };
}

/** Loads Riya (demo student) from curated JSON with zero GitHub network calls. */
export function createDemoState(theme: ThemePreference = 'system'): AppState {
  const evidence = buildEvidenceProfile({
    user: DEMO_STUDENT.github.user,
    repos: DEMO_STUDENT.github.repos,
    readmeRepos: DEMO_STUDENT.github.readmeRepos,
    now: new Date(DEMO_STUDENT.github.capturedAt),
  });
  const role = getRole(ROLES, DEMO_STUDENT.profile.targetRole);
  return {
    ...createInitialState(),
    step: 'gap',
    theme,
    profileReady: true,
    evidenceRecorded: true,
    profile: {
      name: DEMO_STUDENT.profile.name ?? '',
      year: DEMO_STUDENT.profile.year,
      weeklyHours: DEMO_STUDENT.profile.weeklyHours,
      targetRole: DEMO_STUDENT.profile.targetRole,
      interests: [...DEMO_STUDENT.profile.interests],
      githubUsername: DEMO_STUDENT.profile.githubUsername ?? '',
      selfRatings: { ...DEMO_STUDENT.profile.selfRatings },
    },
    evidence,
    selectedProjectId: role.projects[0]?.id ?? null,
    checkInDraft: {
      exams: false,
      newInterest: false,
      interestRole: defaultAlternateRole(DEMO_STUDENT.profile.targetRole),
    },
  };
}

function readPersistedStage(raw: unknown): EducationStage {
  return typeof raw === 'string' && VALID_STAGES.has(raw) ? (raw as EducationStage) : 'college';
}

function readPersistedConstraints(raw: unknown): StreamConstraints {
  if (
    !isRecord(raw) ||
    typeof raw['budget'] !== 'string' ||
    !VALID_BUDGETS.has(raw['budget']) ||
    typeof raw['maxYearsToEarn'] !== 'number' ||
    typeof raw['willingToRelocate'] !== 'boolean'
  ) {
    return DEFAULT_STREAM_CONSTRAINTS;
  }
  return {
    budget: raw['budget'] as BudgetLevel,
    maxYearsToEarn: raw['maxYearsToEarn'],
    willingToRelocate: raw['willingToRelocate'],
  };
}

/** Parses and validates exported/persisted JSON state. */
export function importStateJson(
  raw: string,
):
  { readonly ok: true; readonly state: AppState } | { readonly ok: false; readonly error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' };
  }
  if (
    !isRecord(parsed) ||
    parsed['version'] !== 1 ||
    typeof parsed['step'] !== 'string' ||
    !VALID_STEPS.has(parsed['step']) ||
    typeof parsed['theme'] !== 'string' ||
    !VALID_THEMES.has(parsed['theme']) ||
    typeof parsed['profileReady'] !== 'boolean' ||
    !isValidProfile(parsed['profile']) ||
    !isValidMetadata(parsed)
  ) {
    return { ok: false, error: 'That JSON file does not match NextMove v1 state.' };
  }
  return {
    ok: true,
    state: {
      ...createInitialState(),
      ...(parsed as unknown as AppState),
      stage: readPersistedStage(parsed['stage']),
      streamConstraints: readPersistedConstraints(parsed['streamConstraints']),
      lastReroute: null,
    },
  };
}

/** Serialises state for export or persistence (omits transient unapproved reroute objects). */
export function exportStateJson(state: AppState): string {
  const serialisable: AppState = { ...state, lastReroute: null };
  return JSON.stringify(serialisable, null, 2);
}

/** Reads persisted state from `localStorage`, falling back cleanly on corrupt data. */
export function loadPersistedState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const result = importStateJson(raw);
    return result.ok ? result.state : createInitialState();
  } catch {
    return createInitialState();
  }
}

/** Writes state to `localStorage` under `nextmove.v1`, ignoring storage quota failures. */
export function savePersistedState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, exportStateJson(state));
  } catch {
    // Ignore private-mode or quota errors cleanly.
  }
}
