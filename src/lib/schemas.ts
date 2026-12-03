/**
 * @module lib/schemas
 * Strict Zod request and response schemas for every API endpoint, paired with
 * `@google/genai` `Schema` definitions for structured JSON output.
 */
import { Type, type Schema } from '@google/genai';
import { z } from 'zod';
import { API, DATA_RULES, MONTHS_PER_YEAR, PLANNER, STUDENT_LIMITS } from '../config';
import {
  BudgetLevelSchema,
  EducationStageSchema,
  InterestTagSchema,
  RiasecDimensionSchema,
  RoleIdSchema,
} from '../data/schemas';

const KEBAB_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_ID_LENGTH = 60;
const MAX_SKILL_LIST = 12;
const MAX_REPO_TOPICS = 20;
const MAX_TOP_LANGUAGES = 6;
const MAX_TASK_MINUTES = 1800;

const skillIdSchema = z.string().regex(KEBAB_ID).max(MAX_ID_LENGTH);
const shortText = (max: number) => z.string().trim().min(1).max(max);

/** Content source flag returned on every AI-backed endpoint (SPEC section 5). */
export type ResponseSource = 'ai' | 'fallback';

// ---------------------------------------------------------------------------
// POST /api/explain
// ---------------------------------------------------------------------------

/** Strict request schema for `/api/explain`. */
export const ExplainRequestSchema = z.strictObject({
  roleId: RoleIdSchema,
  gaps: z
    .array(
      z.strictObject({
        skillId: skillIdSchema,
        skillName: shortText(DATA_RULES.maxTextLength),
        status: z.enum(['partial', 'missing']),
        evidence: shortText(DATA_RULES.maxTextLength),
      }),
    )
    .min(1)
    .max(API.maxExplainItems),
});

/** Validated Gemini JSON schema for `/api/explain`. */
export const ExplainModelResponseSchema = z.strictObject({
  explanations: z
    .array(
      z.strictObject({
        skillId: skillIdSchema,
        why: shortText(API.maxExplainChars),
      }),
    )
    .min(1)
    .max(API.maxExplainItems),
});

/** `@google/genai` responseSchema for `/api/explain`. */
export const EXPLAIN_GEMINI_SCHEMA: Schema = {
  type: Type.OBJECT,
  required: ['explanations'],
  properties: {
    explanations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['skillId', 'why'],
        properties: {
          skillId: { type: Type.STRING },
          why: { type: Type.STRING },
        },
      },
    },
  },
};

// ---------------------------------------------------------------------------
// POST /api/projects
// ---------------------------------------------------------------------------

/** Strict request schema for `/api/projects`. */
export const ProjectsRequestSchema = z.strictObject({
  roleId: RoleIdSchema,
  topGapIds: z.array(skillIdSchema).max(MAX_SKILL_LIST),
  gapSkillIds: z.array(skillIdSchema).max(MAX_SKILL_LIST).optional(),
  interests: z.array(InterestTagSchema).max(STUDENT_LIMITS.maxInterests),
  weeklyHours: z.number().min(STUDENT_LIMITS.minWeeklyHours).max(STUDENT_LIMITS.maxWeeklyHours),
  note: z.string().trim().max(API.maxNoteChars).optional(),
});

/** Validated Gemini JSON schema for `/api/projects`. */
export const ProjectsModelResponseSchema = z.strictObject({
  projects: z
    .array(
      z.strictObject({
        title: shortText(API.maxTaskTitleChars),
        pitch: shortText(DATA_RULES.maxTextLength),
        skills: z.array(skillIdSchema).min(1).max(MAX_SKILL_LIST),
        milestones: z
          .array(
            z.strictObject({
              title: shortText(API.maxTaskTitleChars),
              hours: z.number().positive().max(DATA_RULES.maxMilestoneHours),
            }),
          )
          .length(DATA_RULES.milestonesPerProject),
        recruiterSees: shortText(DATA_RULES.maxTextLength),
        readmeChecklist: z
          .array(shortText(API.maxTaskTitleChars))
          .min(DATA_RULES.minReadmeItems)
          .max(8),
      }),
    )
    .length(API.maxProjectsReturned),
});

/** `@google/genai` responseSchema for `/api/projects`. */
export const PROJECTS_GEMINI_SCHEMA: Schema = {
  type: Type.OBJECT,
  required: ['projects'],
  properties: {
    projects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['title', 'pitch', 'skills', 'milestones', 'recruiterSees', 'readmeChecklist'],
        properties: {
          title: { type: Type.STRING },
          pitch: { type: Type.STRING },
          skills: { type: Type.ARRAY, items: { type: Type.STRING } },
          milestones: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              required: ['title', 'hours'],
              properties: {
                title: { type: Type.STRING },
                hours: { type: Type.NUMBER },
              },
            },
          },
          recruiterSees: { type: Type.STRING },
          readmeChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
  },
};

// ---------------------------------------------------------------------------
// POST /api/live
// ---------------------------------------------------------------------------

/** Strict request schema for `/api/live`. */
export const LiveRequestSchema = z.strictObject({
  roleId: RoleIdSchema,
  year: z.int().min(STUDENT_LIMITS.minYear).max(STUDENT_LIMITS.maxYear),
  location: z.string().trim().max(API.maxLocationChars).optional(),
  interests: z.array(InterestTagSchema).max(STUDENT_LIMITS.maxInterests).optional(),
});

/** Validated Gemini JSON schema for formatting grounded search results. */
export const LiveModelResponseSchema = z.strictObject({
  results: z
    .array(
      z.strictObject({
        title: shortText(API.maxTaskTitleChars),
        summary: shortText(API.maxSummaryChars),
        sourceIndex: z.int().min(0),
      }),
    )
    .max(API.maxLiveResults),
});

/** `@google/genai` responseSchema for formatting grounded search results. */
export const LIVE_GEMINI_SCHEMA: Schema = {
  type: Type.OBJECT,
  required: ['results'],
  properties: {
    results: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['title', 'summary', 'sourceIndex'],
        properties: {
          title: { type: Type.STRING },
          summary: { type: Type.STRING },
          sourceIndex: { type: Type.INTEGER },
        },
      },
    },
  },
};

// ---------------------------------------------------------------------------
// POST /api/profile
// ---------------------------------------------------------------------------

/** Strict request schema for `/api/profile`. */
export const ProfileRequestSchema = z.strictObject({
  roleId: RoleIdSchema,
  year: z.int().min(STUDENT_LIMITS.minYear).max(STUDENT_LIMITS.maxYear),
  name: z.string().trim().max(STUDENT_LIMITS.maxNameLength).optional(),
  interests: z.array(InterestTagSchema).max(STUDENT_LIMITS.maxInterests).optional(),
  evidenceSummary: z.strictObject({
    originalRepos: z.int().min(0).max(1000),
    totalStars: z.int().min(0).max(1_000_000),
    topLanguages: z.array(shortText(40)).max(MAX_TOP_LANGUAGES),
    topTopics: z.array(shortText(50)).max(MAX_REPO_TOPICS),
    strongSkills: z.array(shortText(80)).max(MAX_SKILL_LIST),
    selectedProjectTitle: z.string().trim().max(API.maxTaskTitleChars).optional(),
  }),
});

/** Validated Gemini JSON schema for `/api/profile`. */
export const ProfileModelResponseSchema = z.strictObject({
  githubBio: shortText(API.maxGitHubBioChars),
  linkedinHeadline: shortText(API.maxLinkedInHeadlineChars),
  about: shortText(API.maxAboutChars),
});

/** `@google/genai` responseSchema for `/api/profile`. */
export const PROFILE_GEMINI_SCHEMA: Schema = {
  type: Type.OBJECT,
  required: ['githubBio', 'linkedinHeadline', 'about'],
  properties: {
    githubBio: { type: Type.STRING },
    linkedinHeadline: { type: Type.STRING },
    about: { type: Type.STRING },
  },
};

// ---------------------------------------------------------------------------
// POST /api/week
// ---------------------------------------------------------------------------

/** Strict request schema for `/api/week`. */
export const WeekRequestSchema = z.strictObject({
  roleId: RoleIdSchema,
  weekNumber: z.int().min(1).max(520),
  tasks: z
    .array(
      z.strictObject({
        id: shortText(MAX_ID_LENGTH),
        category: z.enum(['learn', 'build', 'apply']),
        title: shortText(API.maxTaskTitleChars),
        detail: shortText(API.maxTaskDetailChars),
        minutes: z.int().min(PLANNER.minTaskMinutes).max(MAX_TASK_MINUTES),
      }),
    )
    .min(PLANNER.minTasks)
    .max(PLANNER.maxTasks),
});

/** Validated Gemini JSON schema for `/api/week` (wording only). */
export const WeekModelResponseSchema = z.strictObject({
  tasks: z
    .array(
      z.strictObject({
        id: shortText(MAX_ID_LENGTH),
        title: shortText(API.maxTaskTitleChars),
        detail: shortText(API.maxTaskDetailChars),
      }),
    )
    .min(PLANNER.minTasks)
    .max(PLANNER.maxTasks),
});

/** `@google/genai` responseSchema for `/api/week`. */
export const WEEK_GEMINI_SCHEMA: Schema = {
  type: Type.OBJECT,
  required: ['tasks'],
  properties: {
    tasks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['id', 'title', 'detail'],
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
        },
      },
    },
  },
};

// ---------------------------------------------------------------------------
// POST /api/match
// ---------------------------------------------------------------------------

/** Strict request schema for `/api/match`. */
export const MatchRequestSchema = z.strictObject({
  roleId: RoleIdSchema,
  year: z.int().min(STUDENT_LIMITS.minYear).max(STUDENT_LIMITS.maxYear),
  currentMonth: z.int().min(1).max(MONTHS_PER_YEAR),
  interests: z.array(InterestTagSchema).max(STUDENT_LIMITS.maxInterests),
  repoTopics: z.array(shortText(50)).max(MAX_REPO_TOPICS).optional(),
  gapSkillIds: z.array(skillIdSchema).max(MAX_SKILL_LIST).optional(),
  topGapIds: z.array(skillIdSchema).max(MAX_SKILL_LIST).optional(),
  eligibleOnly: z.boolean().optional(),
});

// ---------------------------------------------------------------------------
// POST /api/explain-stream
// ---------------------------------------------------------------------------

/** Strict request schema for `/api/explain-stream`. */
export const ExplainStreamRequestSchema = z.strictObject({
  stage: EducationStageSchema,
  topDimensions: z.array(RiasecDimensionSchema).min(1).max(3),
  constraints: z.strictObject({
    budget: BudgetLevelSchema,
    maxYearsToEarn: z.int().min(1).max(10),
    willingToRelocate: z.boolean(),
  }),
  streams: z
    .array(
      z.strictObject({
        streamId: skillIdSchema,
        name: shortText(DATA_RULES.maxTextLength),
        fitPercent: z.int().min(0).max(100),
        reasons: z.array(shortText(DATA_RULES.maxTextLength)).max(5),
      }),
    )
    .min(1)
    .max(API.maxStreamExplainItems),
});

/** Validated Gemini JSON schema for `/api/explain-stream`. */
export const ExplainStreamModelResponseSchema = z.strictObject({
  explanations: z
    .array(
      z.strictObject({
        streamId: skillIdSchema,
        why: shortText(API.maxStreamExplainChars),
      }),
    )
    .min(1)
    .max(API.maxStreamExplainItems),
});

/** `@google/genai` responseSchema for `/api/explain-stream`. */
export const EXPLAIN_STREAM_GEMINI_SCHEMA: Schema = {
  type: Type.OBJECT,
  required: ['explanations'],
  properties: {
    explanations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['streamId', 'why'],
        properties: {
          streamId: { type: Type.STRING },
          why: { type: Type.STRING },
        },
      },
    },
  },
};

/** Inferred request payload types. */
export type ExplainRequest = z.infer<typeof ExplainRequestSchema>;
/** Inferred `/api/explain-stream` request payload type. */
export type ExplainStreamRequest = z.infer<typeof ExplainStreamRequestSchema>;
/** Inferred `/api/projects` request payload type. */
export type ProjectsRequest = z.infer<typeof ProjectsRequestSchema>;
/** Inferred `/api/live` request payload type. */
export type LiveRequest = z.infer<typeof LiveRequestSchema>;
/** Inferred `/api/profile` request payload type. */
export type ProfileRequest = z.infer<typeof ProfileRequestSchema>;
/** Inferred `/api/week` request payload type. */
export type WeekRequest = z.infer<typeof WeekRequestSchema>;
/** Inferred `/api/match` request payload type. */
export type MatchRequest = z.infer<typeof MatchRequestSchema>;
