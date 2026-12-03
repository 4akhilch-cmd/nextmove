import { describe, expect, it } from 'vitest';
import {
  analyzeSkillGap,
  assessSkill,
  computeReadiness,
  rankTopGaps,
  type SkillAssessment,
} from '../../src/core/gap';
import {
  buildEvidenceProfile,
  type EvidenceProfile,
  type RepoEvidence,
} from '../../src/core/github';
import { DEMO_STUDENT, ROLES, getRole } from '../../src/data';
import type { Skill } from '../../src/data/schemas';

const backendRole = getRole(ROLES, 'backend');

const makeEvidence = (repos: RepoEvidence[]): EvidenceProfile => ({
  username: 'tester',
  profileUrl: 'https://github.com/tester',
  repoCount: repos.length,
  originalRepoCount: repos.length,
  readmeCount: repos.length,
  totalStars: 0,
  lastPush: repos[0]?.pushedAt ?? null,
  daysSinceLastPush: repos[0]?.daysSincePush ?? null,
  languages: [],
  topics: [],
  repos,
});

const makeRepoEvidence = (overrides: Partial<RepoEvidence> = {}): RepoEvidence => ({
  name: 'repo-1',
  language: 'Python',
  topics: [],
  stars: 0,
  hasReadme: true,
  pushedAt: '2026-11-28T10:00:00Z',
  daysSincePush: 0,
  recencyWeight: 1,
  ...overrides,
});

describe('core/gap with demo student', () => {
  it('computes Riya backend skill gap with factual evidence and top 3 gaps', () => {
    const evidence = buildEvidenceProfile({
      user: DEMO_STUDENT.github.user,
      repos: DEMO_STUDENT.github.repos,
      readmeRepos: DEMO_STUDENT.github.readmeRepos,
      now: new Date(DEMO_STUDENT.github.capturedAt),
    });

    const report = analyzeSkillGap(backendRole, evidence, DEMO_STUDENT.profile.selfRatings);
    expect(report.roleId).toBe('backend');
    expect(report.readinessPercent).toBeGreaterThan(0);
    expect(report.readinessPercent).toBeLessThan(100);
    expect(report.counts.strong + report.counts.partial + report.counts.missing).toBe(
      backendRole.skills.length,
    );

    const langSkill = report.skills.find((s) => s.skill.id === 'backend-language')!;
    expect(langSkill.status).toBe('strong');
    expect(langSkill.evidence).toContain('4 original repos');
    expect(langSkill.evidence).toContain('12 days ago');

    const gitSkill = report.skills.find((s) => s.skill.id === 'git')!;
    expect(gitSkill.status).toBe('strong');
    expect(gitSkill.evidence).toContain('6 original repos on GitHub');

    const restSkill = report.skills.find((s) => s.skill.id === 'rest-apis')!;
    expect(restSkill.status).toBe('partial');
    expect(restSkill.evidence).toContain('Topics (');

    expect(report.topGaps).toHaveLength(3);
    expect(report.topGaps.map((g) => g.skill.id)).toEqual(['testing', 'auth-security', 'docker']);
  });
});

describe('assessSkill evidence formatting and fallback rules', () => {
  const sampleSkill: Skill = {
    id: 'sql-databases',
    name: 'SQL',
    weight: 3,
    languages: ['PLpgSQL', 'TSQL', 'PLSQL', 'SQL'],
    topics: ['sql', 'postgres', 'mysql', 'sqlite'],
    learn: [{ title: 'SQL Docs', url: 'https://roadmap.sh/sql' }],
  };

  it('formats combined language+topic matches, >3 label truncation, pushed today and singular day', () => {
    const profile = makeEvidence([
      makeRepoEvidence({
        name: 'r1',
        language: 'PLpgSQL',
        topics: ['sql', 'postgres', 'mysql', 'sqlite'],
        daysSincePush: 0,
        recencyWeight: 1,
      }),
      makeRepoEvidence({
        name: 'r2',
        language: 'TSQL',
        topics: [],
        daysSincePush: 1,
        recencyWeight: 0.99,
      }),
    ]);

    const strong = assessSkill(sampleSkill, profile, {});
    expect(strong.status).toBe('strong');
    expect(strong.evidence).toContain('PLpgSQL, TSQL and topics (sql, postgres, mysql (+1 more))');
    expect(strong.evidence).toContain('pushed today');

    const singular = assessSkill(
      sampleSkill,
      makeEvidence([
        makeRepoEvidence({
          name: 'only',
          language: null,
          topics: ['sql'],
          daysSincePush: 1,
          recencyWeight: 0.9,
        }),
      ]),
      {},
    );
    expect(singular.status).toBe('partial');
    expect(singular.evidence).toBe('Topics (sql) found in 1 original repo, last pushed 1 day ago');

    const nullPush = assessSkill(
      sampleSkill,
      makeEvidence([
        makeRepoEvidence({
          name: 'unpushed',
          language: 'SQL',
          pushedAt: null,
          daysSincePush: null,
          recencyWeight: 0,
        }),
      ]),
      {},
    );
    expect(nullPush.status).toBe('partial');
    expect(nullPush.evidence).toBe('SQL found in 1 original repo');
  });

  it('handles self-ratings cleanly both with and without GitHub linked', () => {
    expect(assessSkill(sampleSkill, null, { 'sql-databases': 'confident' }).status).toBe('strong');
    expect(assessSkill(sampleSkill, null, { 'sql-databases': 'learning' }).status).toBe('partial');
    expect(assessSkill(sampleSkill, null, { 'sql-databases': 'none' }).status).toBe('missing');
    expect(assessSkill(sampleSkill, null, {}).status).toBe('missing');

    const emptyGitHub = makeEvidence([]);
    const selfConfident = assessSkill(sampleSkill, emptyGitHub, { 'sql-databases': 'confident' });
    expect(selfConfident.status).toBe('partial');
    expect(selfConfident.evidence).toContain('no matching public repos');

    const selfLearning = assessSkill(sampleSkill, emptyGitHub, { 'sql-databases': 'learning' });
    expect(selfLearning.status).toBe('partial');

    const none = assessSkill(sampleSkill, emptyGitHub, {});
    expect(none.status).toBe('missing');
  });

  it('handles empty skills list, 100% readiness, and gap tie-breaking', () => {
    expect(computeReadiness([])).toBe(0);

    const allConfident = Object.fromEntries(
      backendRole.skills.map((s) => [s.id, 'confident' as const]),
    );
    const full = analyzeSkillGap(backendRole, null, allConfident);
    expect(full.readinessPercent).toBe(100);
    expect(full.topGaps).toEqual([]);

    // Tie-breaking: same deficit (1.0): weight-2 partial vs weight-1 missing -> higher weight wins
    const makeAssessment = (
      id: string,
      weight: number,
      status: 'partial' | 'missing',
    ): SkillAssessment => ({
      skill: { ...sampleSkill, id, weight },
      status,
      evidence: '',
      matchedRepos: [],
      evidenceScore: 0,
      deficit: status === 'missing' ? weight : weight * 0.5,
    });
    const list = [
      makeAssessment('w1-missing', 1, 'missing'),
      makeAssessment('w2-partial', 2, 'partial'),
      makeAssessment('w2-partial-second', 2, 'partial'),
    ];
    expect(rankTopGaps(list, 3).map((g) => g.skill.id)).toEqual([
      'w2-partial',
      'w2-partial-second',
      'w1-missing',
    ]);
    expect(rankTopGaps(list, 0)).toEqual([]);

    // Same deficit and weight, missing beats partial
    const sameWeightTie: SkillAssessment[] = [
      { ...makeAssessment('p', 2, 'partial'), deficit: 2 },
      { ...makeAssessment('m', 2, 'missing'), deficit: 2 },
    ];
    expect(rankTopGaps(sameWeightTie, 2).map((g) => g.skill.id)).toEqual(['m', 'p']);
  });
});
