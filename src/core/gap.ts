/**
 * @module core/gap
 * Rules engine for skill-gap analysis (SPEC section 1, screen 2).
 * Compares a student's GitHub evidence profile and self-ratings against a role's
 * required skills, producing deterministic strong/partial/missing ratings,
 * human-readable evidence strings, an overall readiness percentage, and the
 * top 3 gaps ranked by weighted gap severity.
 */
import { GAP, GITHUB } from '../config';
import type { Role, SelfRating, SelfRatings, Skill } from '../data/schemas';
import { minDays, type EvidenceProfile, type RepoEvidence } from './github';

/** Rules-engine rating for one required role skill. */
export type SkillStatus = 'strong' | 'partial' | 'missing';

/** Evaluated result for one skill of a role. */
export interface SkillAssessment {
  readonly skill: Skill;
  readonly status: SkillStatus;
  readonly evidence: string;
  readonly matchedRepos: readonly string[];
  readonly evidenceScore: number;
  readonly deficit: number;
}

/** Complete skill-gap report for a student and target role. */
export interface SkillGapReport {
  readonly roleId: Role['id'];
  readonly roleTitle: string;
  readonly readinessPercent: number;
  readonly counts: Readonly<Record<SkillStatus, number>>;
  readonly skills: readonly SkillAssessment[];
  readonly topGaps: readonly SkillAssessment[];
}

interface RepoMatch {
  readonly repos: readonly RepoEvidence[];
  readonly matchedLanguages: readonly string[];
  readonly matchedTopics: readonly string[];
}

/** Formats a singular/plural noun count cleanly. */
function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${String(count)} ${count === 1 ? singular : pluralForm}`;
}

/** Formats recency suffix like ", last pushed 12 days ago" or ", pushed today". */
function recencyPhrase(days: number | null): string {
  if (days === null) return '';
  if (days === 0) return ', pushed today';
  return `, last pushed ${plural(days, 'day')} ago`;
}

/** Joins up to `GITHUB.maxEvidenceLabels` items into a compact label list. */
function formatLabels(labels: readonly string[]): string {
  const unique = [...new Set(labels)];
  const shown = unique.slice(0, GITHUB.maxEvidenceLabels);
  const rest = unique.length - shown.length;
  return rest > 0 ? `${shown.join(', ')} (+${String(rest)} more)` : shown.join(', ');
}

/** Finds all original repos matching a skill by signal, language or topic. */
function matchSkillRepos(skill: Skill, repos: readonly RepoEvidence[]): RepoMatch {
  if (skill.signal === 'any-repo') {
    return { repos, matchedLanguages: [], matchedTopics: [] };
  }
  const langs = new Set(skill.languages.map((l) => l.toLowerCase()));
  const topics = new Set(skill.topics.map((t) => t.toLowerCase()));
  const matched: RepoEvidence[] = [];
  const hitLangs: string[] = [];
  const hitTopics: string[] = [];
  for (const repo of repos) {
    const matchedLang =
      repo.language !== null && langs.has(repo.language.toLowerCase()) ? repo.language : null;
    const topicHits = repo.topics.filter((t) => topics.has(t));
    if (matchedLang === null && topicHits.length === 0) continue;
    matched.push(repo);
    if (matchedLang !== null) hitLangs.push(matchedLang);
    hitTopics.push(...topicHits);
  }
  return { repos: matched, matchedLanguages: hitLangs, matchedTopics: hitTopics };
}

/** Builds a factual evidence sentence from matched GitHub repos. */
function describeGitHubEvidence(skill: Skill, match: RepoMatch): string {
  const countText = plural(match.repos.length, 'original repo');
  const recency = recencyPhrase(minDays(match.repos.map((r) => r.daysSincePush)));
  if (skill.signal === 'any-repo') {
    return `${countText} on GitHub${recency}`;
  }
  const hasLangs = match.matchedLanguages.length > 0;
  const hasTopics = match.matchedTopics.length > 0;
  if (hasLangs && hasTopics) {
    return `${formatLabels(match.matchedLanguages)} and topics (${formatLabels(match.matchedTopics)}) found in ${countText}${recency}`;
  }
  if (hasLangs) {
    return `${formatLabels(match.matchedLanguages)} found in ${countText}${recency}`;
  }
  return `Topics (${formatLabels(match.matchedTopics)}) found in ${countText}${recency}`;
}

/** Determines status and evidence string when no GitHub repos matched the skill. */
function assessWithoutRepoMatch(
  hasGitHub: boolean,
  rating: SelfRating | undefined,
): { status: SkillStatus; evidence: string } {
  if (!hasGitHub) {
    if (rating === 'confident') {
      return { status: 'strong', evidence: 'Self-rated as confident (no GitHub linked)' };
    }
    if (rating === 'learning') {
      return { status: 'partial', evidence: 'Self-rated as learning (no GitHub linked)' };
    }
    return { status: 'missing', evidence: 'No GitHub linked and not yet self-rated' };
  }
  if (rating === 'confident') {
    return {
      status: 'partial',
      evidence: 'Self-rated as confident, but no matching public repos yet',
    };
  }
  if (rating === 'learning') {
    return { status: 'partial', evidence: 'Self-rated as learning; no matching public repos yet' };
  }
  return { status: 'missing', evidence: 'No matching public repos or self-rating yet' };
}

/** Evaluates a single skill against optional GitHub evidence and self-ratings. */
export function assessSkill(
  skill: Skill,
  evidence: EvidenceProfile | null,
  selfRatings: SelfRatings,
): SkillAssessment {
  const rating = selfRatings[skill.id];
  if (evidence !== null) {
    const match = matchSkillRepos(skill, evidence.repos);
    if (match.repos.length > 0) {
      const score = match.repos.reduce((sum, r) => sum + r.recencyWeight, 0);
      const status: SkillStatus = score >= GAP.strongEvidenceScore ? 'strong' : 'partial';
      return {
        skill,
        status,
        evidence: describeGitHubEvidence(skill, match),
        matchedRepos: match.repos.map((r) => r.name),
        evidenceScore: score,
        deficit: skill.weight * (1 - GAP.statusCredit[status]),
      };
    }
  }
  const fallback = assessWithoutRepoMatch(evidence !== null, rating);
  return {
    skill,
    status: fallback.status,
    evidence: fallback.evidence,
    matchedRepos: [],
    evidenceScore: 0,
    deficit: skill.weight * (1 - GAP.statusCredit[fallback.status]),
  };
}

/** Computes weighted readiness percentage (0-100) from evaluated skills. */
export function computeReadiness(assessments: readonly SkillAssessment[]): number {
  const totalWeight = assessments.reduce((sum, a) => sum + a.skill.weight, 0);
  if (totalWeight === 0) return 0;
  const earned = assessments.reduce(
    (sum, a) => sum + a.skill.weight * GAP.statusCredit[a.status],
    0,
  );
  return Math.round((earned / totalWeight) * GAP.percent);
}

/** Selects the top gaps (non-strong skills) ordered by deficit, then role weight. */
export function rankTopGaps(
  assessments: readonly SkillAssessment[],
  limit: number = GAP.topGapCount,
): SkillAssessment[] {
  return assessments
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.status !== 'strong')
    .sort(
      (a, b) =>
        b.item.deficit - a.item.deficit ||
        b.item.skill.weight - a.item.skill.weight ||
        (a.item.status === 'missing' ? 0 : 1) - (b.item.status === 'missing' ? 0 : 1) ||
        a.index - b.index,
    )
    .slice(0, Math.max(0, limit))
    .map(({ item }) => item);
}

/** Counts how many skills fell into each status bucket. */
function countStatuses(assessments: readonly SkillAssessment[]): Record<SkillStatus, number> {
  const counts: Record<SkillStatus, number> = { strong: 0, partial: 0, missing: 0 };
  for (const item of assessments) counts[item.status] += 1;
  return counts;
}

/** Produces the complete skill-gap report for a role. */
export function analyzeSkillGap(
  role: Role,
  evidence: EvidenceProfile | null,
  selfRatings: SelfRatings,
): SkillGapReport {
  const skills = role.skills.map((skill) => assessSkill(skill, evidence, selfRatings));
  return {
    roleId: role.id,
    roleTitle: role.title,
    readinessPercent: computeReadiness(skills),
    counts: countStatuses(skills),
    skills,
    topGaps: rankTopGaps(skills),
  };
}
