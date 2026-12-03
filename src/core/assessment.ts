/**
 * @module core/assessment
 * Scores the 10-question interest + aptitude check into a normalised
 * 6-dimension RIASEC profile (`R`, `I`, `A`, `S`, `E`, `C`). Pure and
 * deterministic so downstream stream ranking is completely auditable.
 */
import { ASSESSMENT_RULES, MATCH, RIASEC_DIMENSIONS, RIASEC_LABELS } from '../config';
import type { AssessmentQuestion, RiasecDimension } from '../data/schemas';

/** Student answers keyed by question id -> chosen option id (`a`..`d`). */
export type AssessmentAnswers = Readonly<Record<string, string>>;

/** Numeric score map across all six RIASEC dimensions. */
export type RiasecScores = Readonly<Record<RiasecDimension, number>>;

/** Scored 6-dimension interest and aptitude profile. */
export interface RiasecProfile {
  readonly raw: RiasecScores;
  readonly normalised: RiasecScores;
  readonly topDimensions: readonly RiasecDimension[];
  readonly answeredCount: number;
  readonly totalQuestions: number;
  readonly complete: boolean;
}

/** Creates a zeroed 6-dimension score record. */
function zeroScores(): Record<RiasecDimension, number> {
  return { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
}

/** Computes the maximum achievable raw score per dimension across the question bank. */
export function maxPossibleScores(
  questions: readonly AssessmentQuestion[],
): Record<RiasecDimension, number> {
  const maxes = zeroScores();
  for (const question of questions) {
    for (const dim of RIASEC_DIMENSIONS) {
      const best = Math.max(...question.options.map((opt) => opt.weights[dim] ?? 0));
      maxes[dim] += best;
    }
  }
  return maxes;
}

/** Rounds a normalised score cleanly to avoid floating-point noise. */
function roundScore(value: number): number {
  return Math.round(value * MATCH.scorePrecision) / MATCH.scorePrecision;
}

/**
 * Scores the student's answers into a 6-dimension RIASEC profile, normalising
 * each dimension by its maximum possible score across the question bank.
 */
export function scoreAssessment(
  questions: readonly AssessmentQuestion[],
  answers: AssessmentAnswers,
): RiasecProfile {
  const raw = zeroScores();
  let answeredCount = 0;
  for (const question of questions) {
    const choiceId = answers[question.id];
    const option = question.options.find((opt) => opt.id === choiceId);
    if (!option) continue;
    answeredCount += 1;
    for (const dim of RIASEC_DIMENSIONS) {
      raw[dim] += option.weights[dim] ?? 0;
    }
  }
  const maxes = maxPossibleScores(questions);
  const normalised = zeroScores();
  for (const dim of RIASEC_DIMENSIONS) {
    normalised[dim] = maxes[dim] > 0 ? roundScore(raw[dim] / maxes[dim]) : 0;
  }
  const topDimensions = [...RIASEC_DIMENSIONS]
    .sort((a, b) => normalised[b] - normalised[a] || raw[b] - raw[a])
    .slice(0, ASSESSMENT_RULES.topDimensionsCount);
  return {
    raw,
    normalised,
    topDimensions,
    answeredCount,
    totalQuestions: questions.length,
    complete: questions.length > 0 && answeredCount === questions.length,
  };
}

/** Converts a 6-dimension RIASEC map into an ordered numeric vector `[R,I,A,S,E,C]`. */
export function riasecToVector(scores: RiasecScores): number[] {
  return RIASEC_DIMENSIONS.map((dim) => scores[dim]);
}

/** Returns a short plain-English label summarising the student's top two dimensions. */
export function describeRiasecProfile(profile: RiasecProfile): string {
  if (profile.answeredCount === 0) {
    return 'Complete the 10-question check to see your interest and aptitude profile.';
  }
  const labels = profile.topDimensions.map((dim) => RIASEC_LABELS[dim]);
  return `Top strengths: ${labels.join(' + ')}`;
}
