/**
 * @module data/schemas
 * Zod schemas and inferred types for the curated data files and the student
 * profile. Data is validated when it is loaded, so a bad edit fails fast in
 * tests and CI instead of misleading a student.
 */
import { z } from 'zod';
import {
  DATA_RULES,
  GITHUB,
  INTEREST_TAGS,
  MONTHS_PER_YEAR,
  OPPORTUNITY_TYPES,
  ROLE_IDS,
  SELF_RATINGS,
  SKILL_SIGNALS,
  STUDENT_LIMITS,
} from '../config';

const KEBAB_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const GITHUB_TOPIC = /^[a-z0-9][a-z0-9-]{0,49}$/;
const MAX_ID_LENGTH = 60;
const MAX_LIST_LENGTH = 30;

/** True when every element of the list is distinct. */
function isUnique(values: readonly unknown[]): boolean {
  return new Set(values).size === values.length;
}

const idSchema = z.string().regex(KEBAB_ID).max(MAX_ID_LENGTH);
const textSchema = z.string().trim().min(1).max(DATA_RULES.maxTextLength);
const httpsUrlSchema = z.url({ protocol: /^https$/, hostname: z.regexes.domain });
const uniqueList = <T extends z.ZodType>(item: T) =>
  z.array(item).max(MAX_LIST_LENGTH).refine(isUnique, { error: 'Items must be unique' });

/** One of the seven supported role ids. */
export const RoleIdSchema = z.enum(ROLE_IDS);
/** An interest tag from the shared vocabulary. */
export const InterestTagSchema = z.enum(INTEREST_TAGS);
/** A self-rating for one skill. */
export const SelfRatingSchema = z.enum(SELF_RATINGS);

/** A free learning resource (official docs or roadmap.sh). */
export const LearnLinkSchema = z.strictObject({ title: textSchema, url: httpsUrlSchema });

/** A skill a role needs, with the GitHub evidence that counts for it. */
export const SkillSchema = z.strictObject({
  id: idSchema,
  name: textSchema,
  weight: z.int().min(DATA_RULES.minSkillWeight).max(DATA_RULES.maxSkillWeight),
  languages: uniqueList(textSchema),
  topics: uniqueList(z.string().regex(GITHUB_TOPIC)),
  signal: z.enum(SKILL_SIGNALS).optional(),
  learn: z.array(LearnLinkSchema).min(1),
});

/** A project milestone with an hour estimate. */
export const MilestoneSchema = z.strictObject({
  title: textSchema,
  hours: z.number().positive().max(DATA_RULES.maxMilestoneHours),
});

/** A curated portfolio project (the deterministic fallback for /api/projects). */
export const ProjectSchema = z.strictObject({
  id: idSchema,
  title: textSchema,
  pitch: textSchema,
  skills: uniqueList(idSchema).min(1),
  tags: uniqueList(InterestTagSchema),
  milestones: z.array(MilestoneSchema).length(DATA_RULES.milestonesPerProject),
  recruiterSees: textSchema,
  readmeChecklist: z.array(textSchema).min(DATA_RULES.minReadmeItems),
});

/** A target role with weighted skills and fallback projects. */
export const RoleSchema = z.strictObject({
  id: RoleIdSchema,
  title: textSchema,
  summary: textSchema,
  interests: uniqueList(InterestTagSchema).min(1),
  skills: z.array(SkillSchema).min(DATA_RULES.minSkillsPerRole).max(DATA_RULES.maxSkillsPerRole),
  projects: z.array(ProjectSchema).length(DATA_RULES.projectsPerRole),
  source: httpsUrlSchema.refine((url) => new URL(url).hostname === DATA_RULES.roadmapHost, {
    error: 'Role source must be a roadmap.sh URL',
  }),
});

/** The whole roles.json file. */
export const RolesFileSchema = z.array(RoleSchema).length(DATA_RULES.roleCount);

/** A recurring opportunity. Usual months only, never specific dates. */
export const OpportunitySchema = z.strictObject({
  id: idSchema,
  name: textSchema,
  organiser: textSchema,
  type: z.enum(OPPORTUNITY_TYPES),
  eligibility: textSchema,
  eligibleYears: uniqueList(z.int().min(STUDENT_LIMITS.minYear).max(STUDENT_LIMITS.maxYear)).min(1),
  usualMonths: uniqueList(z.int().min(1).max(MONTHS_PER_YEAR)).min(1),
  roles: uniqueList(RoleIdSchema).min(1),
  tags: uniqueList(InterestTagSchema),
  url: httpsUrlSchema,
});

/** The whole opportunities.json file. */
export const OpportunitiesFileSchema = z.array(OpportunitySchema).min(DATA_RULES.minOpportunities);

/** What a student tells NextMove on the profile screen. */
export const StudentProfileSchema = z.strictObject({
  name: z.string().trim().max(STUDENT_LIMITS.maxNameLength).optional(),
  year: z.int().min(STUDENT_LIMITS.minYear).max(STUDENT_LIMITS.maxYear),
  weeklyHours: z.number().min(STUDENT_LIMITS.minWeeklyHours).max(STUDENT_LIMITS.maxWeeklyHours),
  targetRole: RoleIdSchema,
  interests: uniqueList(InterestTagSchema).max(STUDENT_LIMITS.maxInterests),
  githubUsername: z.string().regex(GITHUB.usernamePattern).optional(),
  selfRatings: z.record(idSchema, SelfRatingSchema),
});

/** Subset of a `/users/{u}/repos` item that NextMove uses (unknown keys are stripped). */
export const GitHubRepoSchema = z.object({
  name: z.string().min(1).max(100),
  fork: z.boolean(),
  language: z.string().max(60).nullable(),
  topics: z.array(z.string().max(50)).max(GITHUB.maxTopicsPerRepo).default([]),
  stargazers_count: z.int().nonnegative(),
  pushed_at: z.iso.datetime().nullable(),
  html_url: z.url({ protocol: /^https$/ }),
  description: z.string().max(400).nullable().optional(),
});

/** Subset of a `/users/{u}` response that NextMove uses. */
export const GitHubUserSchema = z.object({
  login: z.string().regex(GITHUB.usernamePattern),
  name: z.string().max(255).nullable(),
  html_url: z.url({ protocol: /^https$/ }),
  public_repos: z.int().nonnegative(),
  avatar_url: z.url({ protocol: /^https$/ }).optional(),
});

/** A recorded GitHub snapshot, so the demo never depends on the network. */
export const GitHubSnapshotSchema = z.strictObject({
  capturedAt: z.iso.datetime(),
  user: GitHubUserSchema,
  repos: z.array(GitHubRepoSchema).max(GITHUB.maxRepos),
  readmeRepos: uniqueList(z.string().min(1)),
});

/** The demo student file (Riya). */
export const DemoStudentSchema = z.strictObject({
  persona: z.strictObject({ city: textSchema, degree: textSchema, quote: textSchema }),
  profile: StudentProfileSchema,
  github: GitHubSnapshotSchema,
});

/** A supported role id. */
export type RoleId = z.infer<typeof RoleIdSchema>;
/** An interest tag. */
export type InterestTag = z.infer<typeof InterestTagSchema>;
/** A self-rating value. */
export type SelfRating = z.infer<typeof SelfRatingSchema>;
/** Self-ratings keyed by skill id. */
export type SelfRatings = Readonly<Partial<Record<string, SelfRating>>>;
/** A learning resource. */
export type LearnLink = z.infer<typeof LearnLinkSchema>;
/** A role skill. */
export type Skill = z.infer<typeof SkillSchema>;
/** A project milestone. */
export type Milestone = z.infer<typeof MilestoneSchema>;
/** A portfolio project. */
export type Project = z.infer<typeof ProjectSchema>;
/** A target role. */
export type Role = z.infer<typeof RoleSchema>;
/** A curated opportunity. */
export type Opportunity = z.infer<typeof OpportunitySchema>;
/** A student profile. */
export type StudentProfile = z.infer<typeof StudentProfileSchema>;
/** A recorded GitHub snapshot. */
export type GitHubSnapshot = z.infer<typeof GitHubSnapshotSchema>;
/** The demo student. */
export type DemoStudent = z.infer<typeof DemoStudentSchema>;
