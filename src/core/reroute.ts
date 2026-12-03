/**
 * @module core/reroute
 * Weekly check-in re-routing rules (SPEC section 1, screen 6):
 * - completion < 40% -> next week's load x 0.7
 * - two weeks in a row >= 90% -> next week's load x 1.2 (capped)
 * - exams this week -> next week's load x 0.5 and learn-only tasks
 * - new interest -> propose a role switch with transferable skills and new
 *   gaps, always requiring explicit student approval
 */
import { GAP, REROUTE } from '../config';
import type { Role, RoleId, SelfRatings, Skill } from '../data/schemas';
import { analyzeSkillGap, type SkillAssessment } from './gap';
import type { EvidenceProfile } from './github';

/** Which re-routing branch fired for a check-in. */
export type RerouteKind = 'lighter' | 'steady' | 'stretch' | 'exams' | 'role-switch';

/** Student decision state for a proposed role switch. */
export type RoleSwitchStatus = 'pending' | 'approved' | 'declined';

/** Proposed switch to another target role; never applied without approval. */
export interface RoleSwitchProposal {
  readonly fromRoleId: RoleId;
  readonly fromRoleTitle: string;
  readonly toRoleId: RoleId;
  readonly toRoleTitle: string;
  readonly transferableSkills: readonly Skill[];
  readonly newGaps: readonly SkillAssessment[];
  readonly currentReadiness: number;
  readonly proposedReadiness: number;
  readonly requiresApproval: true;
  readonly status: RoleSwitchStatus;
}

/** Inputs for {@link evaluateCheckIn}. */
export interface CheckInInput {
  readonly currentLoadFactor: number;
  readonly completionRatio: number;
  readonly previousCompletionRatio: number | null;
  readonly examsThisWeek: boolean;
  readonly newInterestRoleId?: RoleId | null;
  readonly currentRole: Role;
  readonly roles: readonly Role[];
  readonly evidence: EvidenceProfile | null;
  readonly selfRatings: SelfRatings;
}

/** Deterministic output of a weekly check-in. */
export interface RerouteDecision {
  readonly kind: RerouteKind;
  readonly nextLoadFactor: number;
  readonly learnOnly: boolean;
  readonly reason: string;
  readonly roleSwitch: RoleSwitchProposal | null;
}

/** Clamps and rounds a load factor into [minLoadFactor, maxLoadFactor]. */
export function clampLoadFactor(factor: number): number {
  const clamped = Math.min(REROUTE.maxLoadFactor, Math.max(REROUTE.minLoadFactor, factor));
  return Math.round(clamped * REROUTE.factorPrecision) / REROUTE.factorPrecision;
}

/** Builds a role-switch proposal showing transferable skills (intersection) and new gaps. */
export function buildRoleSwitchProposal(
  currentRole: Role,
  proposedRole: Role,
  evidence: EvidenceProfile | null,
  selfRatings: SelfRatings,
): RoleSwitchProposal {
  const currentSkillIds = new Set(currentRole.skills.map((s) => s.id));
  const transferableSkills = proposedRole.skills.filter((s) => currentSkillIds.has(s.id));
  const currentReport = analyzeSkillGap(currentRole, evidence, selfRatings);
  const proposedReport = analyzeSkillGap(proposedRole, evidence, selfRatings);
  const newGaps = proposedReport.skills
    .filter((a) => !currentSkillIds.has(a.skill.id) && a.status !== 'strong')
    .sort((a, b) => b.deficit - a.deficit || b.skill.weight - a.skill.weight);
  return {
    fromRoleId: currentRole.id,
    fromRoleTitle: currentRole.title,
    toRoleId: proposedRole.id,
    toRoleTitle: proposedRole.title,
    transferableSkills,
    newGaps,
    currentReadiness: currentReport.readinessPercent,
    proposedReadiness: proposedReport.readinessPercent,
    requiresApproval: true,
    status: 'pending',
  };
}

/** Records the student's explicit approval or decline on a role-switch proposal. */
export function resolveRoleSwitch(
  proposal: RoleSwitchProposal,
  approved: boolean,
): RoleSwitchProposal {
  return {
    ...proposal,
    status: approved ? 'approved' : 'declined',
  };
}

interface LoadAdjustment {
  readonly kind: Exclude<RerouteKind, 'role-switch'>;
  readonly nextLoadFactor: number;
  readonly learnOnly: boolean;
  readonly reason: string;
}

/** True when both the previous week and this week hit the high-completion threshold. */
function isTwoWeekStreak(input: CheckInInput): boolean {
  return (
    input.previousCompletionRatio !== null &&
    input.previousCompletionRatio >= REROUTE.highCompletion &&
    input.completionRatio >= REROUTE.highCompletion
  );
}

/** Computes the load-factor adjustment before any optional role-switch proposal. */
function evaluateLoadAdjustment(input: CheckInInput): LoadAdjustment {
  const pct = Math.round(input.completionRatio * GAP.percent);
  if (input.examsThisWeek) {
    return {
      kind: 'exams',
      nextLoadFactor: clampLoadFactor(input.currentLoadFactor * REROUTE.examFactor),
      learnOnly: true,
      reason: 'Exams this week: halved the load and kept learn-only tasks.',
    };
  }
  if (input.completionRatio < REROUTE.lowCompletion) {
    return {
      kind: 'lighter',
      nextLoadFactor: clampLoadFactor(input.currentLoadFactor * REROUTE.lowCompletionFactor),
      learnOnly: false,
      reason: `Completed ${String(pct)}% (below 40%): trimmed next week's load by 30% to rebuild momentum.`,
    };
  }
  if (isTwoWeekStreak(input)) {
    return {
      kind: 'stretch',
      nextLoadFactor: clampLoadFactor(input.currentLoadFactor * REROUTE.highCompletionFactor),
      learnOnly: false,
      reason: 'Two strong weeks in a row (90%+): increased next week by 20% (within your cap).',
    };
  }
  return {
    kind: 'steady',
    nextLoadFactor: clampLoadFactor(input.currentLoadFactor),
    learnOnly: false,
    reason: `Completed ${String(pct)}%: keeping the same weekly pace.`,
  };
}

/** Evaluates a weekly check-in and returns next week's load, mode and any role-switch proposal. */
export function evaluateCheckIn(input: CheckInInput): RerouteDecision {
  const load = evaluateLoadAdjustment(input);
  const targetId = input.newInterestRoleId ?? null;
  const proposedRole =
    targetId !== null && targetId !== input.currentRole.id
      ? (input.roles.find((r) => r.id === targetId) ?? null)
      : null;
  const roleSwitch = proposedRole
    ? buildRoleSwitchProposal(input.currentRole, proposedRole, input.evidence, input.selfRatings)
    : null;
  if (roleSwitch !== null && load.kind === 'steady') {
    return {
      kind: 'role-switch',
      nextLoadFactor: load.nextLoadFactor,
      learnOnly: load.learnOnly,
      reason: `Proposed switch from ${roleSwitch.fromRoleTitle} to ${roleSwitch.toRoleTitle}. Approve to switch roles.`,
      roleSwitch,
    };
  }
  return { ...load, roleSwitch };
}
