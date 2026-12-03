/**
 * @module core/match
 * Rule-based ranking for opportunities and curated portfolio projects
 * (SPEC section 1 screens 3-4 and section 3). Pure and deterministic.
 */
import { MATCH, MONTH_NAMES } from '../config';
import type { InterestTag, Opportunity, Project, RoleId } from '../data/schemas';
import { monthsUntilNext } from './dates';

/** Opportunity category union. */
export type OpportunityType = Opportunity['type'];

/** Filter and student inputs for {@link rankOpportunities}. */
export interface OpportunityMatchInput {
  readonly year: number;
  readonly targetRole: RoleId;
  readonly interests: readonly InterestTag[];
  readonly currentMonth: number;
  readonly eligibleOnly?: boolean;
  readonly types?: readonly OpportunityType[];
}

/** One ranked opportunity with rule score and plain-language fit reasons. */
export interface RankedOpportunity {
  readonly opportunity: Opportunity;
  readonly eligible: boolean;
  readonly roleMatch: boolean;
  readonly matchedTags: readonly InterestTag[];
  readonly monthsAhead: number;
  readonly score: number;
  readonly fitReasons: readonly string[];
}

/** Inputs for {@link rankProjects}. */
export interface ProjectMatchInput {
  readonly gapSkillIds: readonly string[];
  readonly topGapIds: readonly string[];
  readonly interests: readonly InterestTag[];
}

/** One ranked project with rule score and gap coverage details. */
export interface RankedProject {
  readonly project: Project;
  readonly coveredGapIds: readonly string[];
  readonly coveredTopGapIds: readonly string[];
  readonly matchedTags: readonly InterestTag[];
  readonly score: number;
}

/** Rounds a score in [0, 1] to avoid floating-point noise in comparisons. */
function roundScore(value: number): number {
  return Math.round(value * MATCH.scorePrecision) / MATCH.scorePrecision;
}

/** Intersection of two tag lists, preserving the first list's order. */
function sharedTags(
  itemTags: readonly InterestTag[],
  studentInterests: readonly InterestTag[],
): InterestTag[] {
  const set = new Set(studentInterests);
  return itemTags.filter((tag) => set.has(tag));
}

/** Normalised overlap ratio in [0, 1] between two tag sets. */
function overlapRatio(overlapCount: number, leftSize: number, rightSize: number): number {
  const denom = Math.min(leftSize, rightSize);
  return denom === 0 ? 0 : overlapCount / denom;
}

/** Formats a list of 1-based month numbers into readable names (e.g. "March, April"). */
export function formatUsualMonths(months: readonly number[]): string {
  const sorted = [...new Set(months)].sort((a, b) => a - b);
  if (sorted.length === MONTH_NAMES.length) return 'Year-round';
  return sorted.map((m) => MONTH_NAMES[m - 1] ?? String(m)).join(', ');
}

/** Builds plain-language reasons why an opportunity fits (or does not fit). */
function describeOpportunityFit(
  eligible: boolean,
  roleMatch: boolean,
  matchedTags: readonly InterestTag[],
  monthsAhead: number,
  year: number,
): string[] {
  const reasons: string[] = [
    eligible ? `Open to Year ${String(year)} students` : `Not open to Year ${String(year)}`,
  ];
  if (roleMatch) reasons.push('Matches target role');
  if (matchedTags.length > 0) reasons.push(`Matches interests: ${matchedTags.join(', ')}`);
  if (monthsAhead === 0) {
    reasons.push('Usually opens this month');
  } else if (monthsAhead === 1) {
    reasons.push('Usually opens next month');
  } else {
    reasons.push(`Usually opens in ${String(monthsAhead)} months`);
  }
  return reasons;
}

/** Scores one opportunity against a student's year, role, interests and month. */
function scoreOpportunity(
  opportunity: Opportunity,
  input: OpportunityMatchInput,
): RankedOpportunity {
  const eligible = opportunity.eligibleYears.includes(input.year);
  const roleMatch = opportunity.roles.includes(input.targetRole);
  const matchedTags = sharedTags(opportunity.tags, input.interests);
  const interestRatio = overlapRatio(
    matchedTags.length,
    opportunity.tags.length,
    input.interests.length,
  );
  const score = roundScore(
    (roleMatch ? 1 : 0) * MATCH.opportunityRoleWeight +
      interestRatio * MATCH.opportunityInterestWeight,
  );
  const monthsAhead = monthsUntilNext(opportunity.usualMonths, input.currentMonth);
  return {
    opportunity,
    eligible,
    roleMatch,
    matchedTags,
    monthsAhead,
    score,
    fitReasons: describeOpportunityFit(eligible, roleMatch, matchedTags, monthsAhead, input.year),
  };
}

/** Filters and ranks opportunities by eligibility, role match, interest overlap and timing. */
export function rankOpportunities(
  opportunities: readonly Opportunity[],
  input: OpportunityMatchInput,
): RankedOpportunity[] {
  const eligibleOnly = input.eligibleOnly ?? true;
  const typeSet = input.types && input.types.length > 0 ? new Set(input.types) : null;
  return opportunities
    .filter(
      (o) =>
        (typeSet === null || typeSet.has(o.type)) &&
        (!eligibleOnly || o.eligibleYears.includes(input.year)),
    )
    .map((o) => scoreOpportunity(o, input))
    .sort(
      (a, b) =>
        Number(b.eligible) - Number(a.eligible) ||
        b.score - a.score ||
        a.monthsAhead - b.monthsAhead ||
        a.opportunity.name.localeCompare(b.opportunity.name),
    );
}

/** Ranks projects by how many top gaps they close and their interest overlap. */
export function rankProjects(
  projects: readonly Project[],
  input: ProjectMatchInput,
): RankedProject[] {
  const gapSet = new Set(input.gapSkillIds);
  const topGapSet = new Set(input.topGapIds);
  return projects
    .map((project) => {
      const coveredGapIds = project.skills.filter((id) => gapSet.has(id));
      const coveredTopGapIds = project.skills.filter((id) => topGapSet.has(id));
      const gapRatio =
        topGapSet.size > 0
          ? coveredTopGapIds.length / topGapSet.size
          : gapSet.size > 0
            ? coveredGapIds.length / gapSet.size
            : 1;
      const matchedTags = sharedTags(project.tags, input.interests);
      const interestRatio = overlapRatio(
        matchedTags.length,
        project.tags.length,
        input.interests.length,
      );
      const score = roundScore(
        gapRatio * MATCH.projectGapWeight + interestRatio * MATCH.projectInterestWeight,
      );
      return { project, coveredGapIds, coveredTopGapIds, matchedTags, score };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.coveredGapIds.length - a.coveredGapIds.length ||
        a.project.title.localeCompare(b.project.title),
    );
}

/**
 * Blends a deterministic rule score (70%) with a normalised embedding similarity (30%),
 * clamping both inputs to [0, 1] (SPEC section 3).
 */
export function blendMatchScore(ruleScore: number, embeddingScore: number): number {
  const clampedRule = Math.min(1, Math.max(0, ruleScore));
  const clampedEmbed = Math.min(1, Math.max(0, embeddingScore));
  return roundScore(
    clampedRule * MATCH.ruleBlendWeight + clampedEmbed * MATCH.embeddingBlendWeight,
  );
}
