/**
 * @module ui/constants
 * UI labels, icons and ring geometry. Keeps magic numbers and repeated strings
 * out of view modules while reusing shared limits from `src/config.ts`.
 */
import { APP_NAME, MONTH_NAMES, STUDENT_LIMITS } from '../config';
import type {
  AiMode,
  ContentSource,
  SkillStatus,
  StepId,
  TaskCategory,
  ThemePreference,
} from './types';

/** Ordered list of all 7 journey steps. */
export const STEP_ORDER: readonly StepId[] = [
  'landing',
  'profile',
  'gap',
  'projects',
  'opportunities',
  'polish',
  'week',
] as const;

/** Full step order including the Class 10 / Intermediate Discover step. */
export const FULL_STEP_ORDER: readonly StepId[] = [
  'landing',
  'profile',
  'discover',
  'gap',
  'projects',
  'opportunities',
  'polish',
  'week',
] as const;

/** Step numbers (1-indexed) and short navigation labels. */
export const STEP_META: Readonly<Record<StepId, { readonly num: string; readonly label: string }>> =
  {
    landing: { num: '01', label: 'Start' },
    profile: { num: '02', label: 'Profile' },
    discover: { num: '2B', label: 'Discover' },
    gap: { num: '03', label: 'Skill gap' },
    projects: { num: '04', label: 'Projects' },
    opportunities: { num: '05', label: 'Opportunities' },
    polish: { num: '06', label: 'Profile polish' },
    week: { num: '07', label: 'This week' },
  };

/** Total number of steps in the journey, formatted with two digits. */
export const TOTAL_STEPS_LABEL = '07';

/** Supported monochrome icon names matching `public/icons/<name>.svg`. */
export type IconName =
  | 'alert'
  | 'arrow-left'
  | 'arrow-right'
  | 'calendar'
  | 'check'
  | 'close'
  | 'copy'
  | 'download'
  | 'external'
  | 'github'
  | 'info'
  | 'path'
  | 'refresh'
  | 'search'
  | 'theme'
  | 'upload';

/** Human labels for skill statuses (SPEC section 1, screen 2). */
export const SKILL_STATUS_LABEL: Readonly<Record<SkillStatus, string>> = {
  strong: 'Have',
  partial: 'Partial',
  missing: 'Missing',
};

/** Filled square count (out of 3) for each skill status meter. */
export const SKILL_METER_SQUARES = 3;

/** Filled count per skill status. */
export const SKILL_STATUS_FILLED: Readonly<Record<SkillStatus, number>> = {
  strong: 3,
  partial: 2,
  missing: 1,
};

/** Labels for weekly task categories. */
export const TASK_CATEGORY_LABEL: Readonly<Record<TaskCategory, string>> = {
  learn: 'Learn',
  build: 'Build',
  apply: 'Apply',
};

/** Text shown in the AI status pill (SPEC section 2). */
export const AI_MODE_LABEL: Readonly<Record<AiMode, string>> = {
  checking: 'AI: checking…',
  live: 'AI: live',
  fallback: 'AI: offline fallback',
};

/** Labels for content provenance chips. */
export const SOURCE_LABEL: Readonly<Record<ContentSource, string>> = {
  ai: 'Gemini',
  fallback: 'Curated fallback',
};

/** Labels for the header theme cycle button. */
export const THEME_LABEL: Readonly<Record<ThemePreference, string>> = {
  system: 'Theme: Auto',
  light: 'Theme: Light',
  dark: 'Theme: Dark',
};

/** Next theme when the user clicks the toggle. */
export const NEXT_THEME: Readonly<Record<ThemePreference, ThemePreference>> = {
  system: 'dark',
  dark: 'light',
  light: 'system',
};

/** Progress ring SVG geometry (viewBox 0 0 112 112). */
export const RING_GEOMETRY = {
  viewBox: '0 0 112 112',
  center: 56,
  radius: 46,
  strokeWidth: 9,
  circumference: 2 * Math.PI * 46,
  minPercent: 0,
  maxPercent: 100,
} as const;

/** Single-letter month initials for the 12-month radar strip. */
export const MONTH_INITIALS: readonly string[] = MONTH_NAMES.map((name) => name.slice(0, 1));

/** Re-exported product name and student input limits for convenience. */
export const UI_CONFIG = {
  appName: APP_NAME,
  studentLimits: STUDENT_LIMITS,
  liveResultNotice: 'Live search result, verify on the official site.',
  externalTabHint: ' (opens in a new tab)',
} as const;
