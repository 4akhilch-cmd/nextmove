/**
 * @module core/streams
 * Ranks post-Class-10 options (Telangana / India) by cosine fit against the
 * student's 6-dimension RIASEC profile blended with practical constraints
 * (budget sensitivity, years before earning, relocation). Pure and deterministic.
 */
import {
  BUDGET_LEVELS,
  GAP,
  MATCH,
  RIASEC_DIMENSIONS,
  RIASEC_LABELS,
  STREAM_RANKING,
} from '../config';
import type { BudgetLevel, RiasecDimension, StreamOption } from '../data/schemas';
import { riasecToVector, type RiasecProfile } from './assessment';

/** Practical family/student constraints for post-Class-10 pathway ranking. */
export interface StreamConstraints {
  readonly budget: BudgetLevel;
  readonly maxYearsToEarn: number;
  readonly willingToRelocate: boolean;
}

/** One ranked post-Class-10 stream with fit %, sub-scores and factual reasons. */
export interface RankedStream {
  readonly stream: StreamOption;
  readonly fitPercent: number;
  readonly cosineScore: number;
  readonly constraintScore: number;
  readonly matchedDimensions: readonly RiasecDimension[];
  readonly reasons: readonly string[];
}

/** Default balanced constraints when a student has not adjusted filters yet. */
export const DEFAULT_STREAM_CONSTRAINTS: StreamConstraints = {
  budget: 'medium',
  maxYearsToEarn: 6,
  willingToRelocate: true,
};

/** Rounds a [0, 1] score cleanly. */
function roundScore(value: number): number {
  return Math.round(value * MATCH.scorePrecision) / MATCH.scorePrecision;
}

/** Cosine similarity in [0, 1] between two non-negative numeric vectors. */
export function positiveCosine(a: readonly number[], b: readonly number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    dot += x * y;
    normA += x * x;
    normB += y * y;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : Math.min(1, Math.max(0, dot / denom));
}

/** Scores budget fit based on how close the stream's tier is to the student's ceiling. */
function scoreBudget(streamBudget: BudgetLevel, studentBudget: BudgetLevel): number {
  const diff = BUDGET_LEVELS.indexOf(streamBudget) - BUDGET_LEVELS.indexOf(studentBudget);
  if (diff <= 0) return STREAM_RANKING.budgetExact;
  if (diff === 1) return STREAM_RANKING.budgetOneStepOver;
  return STREAM_RANKING.budgetTwoStepsOver;
}

/** Scores how well the stream fits the student's target years before earning. */
function scoreTimeline(yearsToEarn: number, maxYearsToEarn: number): number {
  const extraYears = yearsToEarn - maxYearsToEarn;
  if (extraYears <= 0) return 1;
  return Math.max(
    STREAM_RANKING.minEarningScore,
    1 - extraYears * STREAM_RANKING.earningYearPenalty,
  );
}

/** Scores relocation compatibility. */
function scoreRelocation(relocationTypical: boolean, willingToRelocate: boolean): number {
  return willingToRelocate || !relocationTypical
    ? STREAM_RANKING.relocationMatch
    : STREAM_RANKING.relocationMismatch;
}

/** Finds RIASEC dimensions that are strong in both student profile and stream. */
function findMatchedDimensions(profile: RiasecProfile, stream: StreamOption): RiasecDimension[] {
  return RIASEC_DIMENSIONS.filter(
    (dim) => profile.normalised[dim] >= 0.4 && stream.riasec[dim] >= 2,
  );
}

/** Builds plain-language reasons explaining a stream's deterministic score. */
function buildStreamReasons(
  stream: StreamOption,
  constraints: StreamConstraints,
  matchedDims: readonly RiasecDimension[],
): string[] {
  const reasons: string[] = [];
  if (matchedDims.length > 0) {
    const labels = matchedDims.slice(0, 2).map((d) => RIASEC_LABELS[d].split(' (')[0] ?? d);
    reasons.push(`Matches your ${labels.join(' & ').toLowerCase()} strengths`);
  }
  if (stream.yearsToEarn <= constraints.maxYearsToEarn) {
    reasons.push(`Typical earning start (~${String(stream.yearsToEarn)} yrs) fits your timeline`);
  } else {
    reasons.push(`Usually takes ~${String(stream.yearsToEarn)} yrs before full-time earning`);
  }
  if (scoreBudget(stream.budgetTier, constraints.budget) === STREAM_RANKING.budgetExact) {
    reasons.push('Fits your budget preference');
  } else {
    reasons.push('May require higher college/coaching budget — check public institutes first');
  }
  if (!constraints.willingToRelocate && stream.relocationTypical) {
    reasons.push('Often involves relocating to a residential institute or academy');
  }
  return reasons;
}

/** Ranks all post-Class-10 stream options by RIASEC cosine fit + practical constraints. */
export function rankStreams(
  streams: readonly StreamOption[],
  profile: RiasecProfile,
  constraints: StreamConstraints = DEFAULT_STREAM_CONSTRAINTS,
): RankedStream[] {
  const studentVec = riasecToVector(profile.normalised);
  return streams
    .map((stream) => {
      const streamVec = riasecToVector(stream.riasec);
      const cosineScore = roundScore(positiveCosine(studentVec, streamVec));
      const constraintScore = roundScore(
        (scoreBudget(stream.budgetTier, constraints.budget) +
          scoreTimeline(stream.yearsToEarn, constraints.maxYearsToEarn) +
          scoreRelocation(stream.relocationTypical, constraints.willingToRelocate)) /
          3,
      );
      const blended =
        cosineScore * STREAM_RANKING.cosineWeight +
        constraintScore * STREAM_RANKING.constraintWeight;
      const matchedDimensions = findMatchedDimensions(profile, stream);
      return {
        stream,
        fitPercent: Math.round(blended * GAP.percent),
        cosineScore,
        constraintScore,
        matchedDimensions,
        reasons: buildStreamReasons(stream, constraints, matchedDimensions),
      };
    })
    .sort(
      (a, b) =>
        b.fitPercent - a.fitPercent ||
        b.cosineScore - a.cosineScore ||
        a.stream.name.localeCompare(b.stream.name),
    );
}
