import { describe, expect, it } from 'vitest';
import { buildEvidenceProfile } from '../../src/core/github';
import {
  buildRoleSwitchProposal,
  clampLoadFactor,
  evaluateCheckIn,
  resolveRoleSwitch,
} from '../../src/core/reroute';
import { DEMO_STUDENT, ROLES, getRole } from '../../src/data';

const backendRole = getRole(ROLES, 'backend');
const fullstackRole = getRole(ROLES, 'fullstack');
const demoEvidence = buildEvidenceProfile({
  user: DEMO_STUDENT.github.user,
  repos: DEMO_STUDENT.github.repos,
  readmeRepos: DEMO_STUDENT.github.readmeRepos,
  now: new Date(DEMO_STUDENT.github.capturedAt),
});

const baseInput = {
  currentLoadFactor: 1,
  completionRatio: 0.75,
  previousCompletionRatio: 0.75,
  examsThisWeek: false,
  currentRole: backendRole,
  roles: ROLES,
  evidence: demoEvidence,
  selfRatings: DEMO_STUDENT.profile.selfRatings,
};

describe('core/reroute', () => {
  it('clamps load factors to [0.3, 1.5] rounded to 2 decimals', () => {
    expect(clampLoadFactor(0.1)).toBe(0.3);
    expect(clampLoadFactor(2.5)).toBe(1.5);
    expect(clampLoadFactor(0.7 * 0.7)).toBe(0.49);
  });

  it('trims load x0.7 when completion is strictly below 40% and stays steady at 40%', () => {
    const low = evaluateCheckIn({ ...baseInput, completionRatio: 0.39 });
    expect(low.kind).toBe('lighter');
    expect(low.nextLoadFactor).toBe(0.7);
    expect(low.learnOnly).toBe(false);
    expect(low.roleSwitch).toBeNull();

    const floored = evaluateCheckIn({
      ...baseInput,
      currentLoadFactor: 0.35,
      completionRatio: 0.2,
    });
    expect(floored.nextLoadFactor).toBe(0.3);

    const boundary = evaluateCheckIn({ ...baseInput, completionRatio: 0.4 });
    expect(boundary.kind).toBe('steady');
    expect(boundary.nextLoadFactor).toBe(1);
  });

  it('increases load x1.2 (capped at 1.5) only after two consecutive weeks >= 90%', () => {
    const firstHigh = evaluateCheckIn({
      ...baseInput,
      previousCompletionRatio: null,
      completionRatio: 0.95,
    });
    expect(firstHigh.kind).toBe('steady');
    expect(firstHigh.nextLoadFactor).toBe(1);

    const prevLow = evaluateCheckIn({
      ...baseInput,
      previousCompletionRatio: 0.89,
      completionRatio: 1,
    });
    expect(prevLow.kind).toBe('steady');

    const streak = evaluateCheckIn({
      ...baseInput,
      previousCompletionRatio: 0.9,
      completionRatio: 0.9,
    });
    expect(streak.kind).toBe('stretch');
    expect(streak.nextLoadFactor).toBe(1.2);

    const capped = evaluateCheckIn({
      ...baseInput,
      currentLoadFactor: 1.4,
      previousCompletionRatio: 1,
      completionRatio: 1,
    });
    expect(capped.kind).toBe('stretch');
    expect(capped.nextLoadFactor).toBe(1.5);
  });

  it('halves load and forces learn-only tasks on exam weeks (taking precedence)', () => {
    const exams = evaluateCheckIn({
      ...baseInput,
      examsThisWeek: true,
      completionRatio: 0.2,
    });
    expect(exams.kind).toBe('exams');
    expect(exams.nextLoadFactor).toBe(0.5);
    expect(exams.learnOnly).toBe(true);
  });

  it('proposes a role switch with transferable skills and new gaps, requiring student approval', () => {
    const decision = evaluateCheckIn({
      ...baseInput,
      newInterestRoleId: 'fullstack',
    });
    expect(decision.kind).toBe('role-switch');
    expect(decision.roleSwitch).not.toBeNull();
    const proposal = decision.roleSwitch!;
    expect(proposal.requiresApproval).toBe(true);
    expect(proposal.status).toBe('pending');
    expect(proposal.fromRoleId).toBe('backend');
    expect(proposal.toRoleId).toBe('fullstack');

    // Transferable skills are the exact intersection of backend and fullstack skill ids
    const backendIds = new Set(backendRole.skills.map((s) => s.id));
    const expectedShared = fullstackRole.skills
      .filter((s) => backendIds.has(s.id))
      .map((s) => s.id);
    expect(proposal.transferableSkills.map((s) => s.id)).toEqual(expectedShared);

    // New gaps are non-strong skills exclusive to fullstack (e.g. ui-framework, html-css, javascript)
    expect(
      proposal.newGaps.every((g) => !backendIds.has(g.skill.id) && g.status !== 'strong'),
    ).toBe(true);
    expect(proposal.newGaps.some((g) => g.skill.id === 'ui-framework')).toBe(true);

    // Approval and decline are pure and immutable
    const approved = resolveRoleSwitch(proposal, true);
    const declined = resolveRoleSwitch(proposal, false);
    expect(approved.status).toBe('approved');
    expect(declined.status).toBe('declined');
    expect(proposal.status).toBe('pending');
  });

  it('ignores same-role or unknown role switch and preserves roleSwitch alongside exam adjustment', () => {
    const same = evaluateCheckIn({ ...baseInput, newInterestRoleId: 'backend' });
    expect(same.roleSwitch).toBeNull();
    expect(same.kind).toBe('steady');

    const unknown = evaluateCheckIn({
      ...baseInput,
      roles: [backendRole],
      newInterestRoleId: 'android',
    });
    expect(unknown.roleSwitch).toBeNull();

    const examsAndSwitch = evaluateCheckIn({
      ...baseInput,
      examsThisWeek: true,
      newInterestRoleId: 'data-ml',
    });
    expect(examsAndSwitch.kind).toBe('exams');
    expect(examsAndSwitch.learnOnly).toBe(true);
    expect(examsAndSwitch.roleSwitch?.toRoleId).toBe('data-ml');

    // Direct helper check without GitHub
    const direct = buildRoleSwitchProposal(backendRole, fullstackRole, null, {});
    expect(direct.currentReadiness).toBe(0);
    expect(direct.proposedReadiness).toBe(0);
  });
});
