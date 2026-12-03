import { describe, expect, it } from 'vitest';
import { DATA_RULES, ROLE_IDS } from '../../src/config';
import {
  DEMO_STUDENT,
  OPPORTUNITIES,
  ROLES,
  findDemoIssues,
  findDuplicates,
  findOpportunityIssues,
  findRoleIssues,
  getRole,
  loadDemoStudent,
  loadOpportunities,
  loadRoles,
} from '../../src/data';
import {
  DEMO_STUDENT as CURATED_DEMO,
  OPPORTUNITIES as CURATED_OPPS,
  ROLES as CURATED_ROLES,
  getRole as getCuratedRole,
} from '../../src/data/curated';
import type { Opportunity, Role } from '../../src/data/schemas';

describe('curated data files', () => {
  it('loads all 7 roles with valid skills, roadmap.sh sources and 3 fallback projects each', () => {
    expect(ROLES).toHaveLength(DATA_RULES.roleCount);
    expect(new Set(ROLES.map((r) => r.id))).toEqual(new Set(ROLE_IDS));
    for (const role of ROLES) {
      expect(role.projects).toHaveLength(DATA_RULES.projectsPerRole);
      expect(new URL(role.source).hostname).toBe(DATA_RULES.roadmapHost);
      const skillIds = new Set(role.skills.map((s) => s.id));
      for (const project of role.projects) {
        expect(project.milestones).toHaveLength(DATA_RULES.milestonesPerProject);
        for (const skillId of project.skills) {
          expect(skillIds.has(skillId)).toBe(true);
        }
      }
    }
  });

  it('loads at least 15 recurring opportunities with official https URLs and usual months only', () => {
    expect(OPPORTUNITIES.length).toBeGreaterThanOrEqual(DATA_RULES.minOpportunities);
    expect(findOpportunityIssues(OPPORTUNITIES)).toEqual([]);
    for (const opp of OPPORTUNITIES) {
      expect(opp.url.startsWith('https://')).toBe(true);
      expect(opp.usualMonths.length).toBeGreaterThan(0);
      for (const month of opp.usualMonths) {
        expect(month).toBeGreaterThanOrEqual(1);
        expect(month).toBeLessThanOrEqual(12);
      }
    }
  });

  it('loads Riya demo student with 7 repos, backend target, and valid cross-references', () => {
    expect(DEMO_STUDENT.profile.name).toBe('Riya');
    expect(DEMO_STUDENT.profile.year).toBe(2);
    expect(DEMO_STUDENT.profile.targetRole).toBe('backend');
    expect(DEMO_STUDENT.github.repos).toHaveLength(7);
    expect(findDemoIssues(DEMO_STUDENT, ROLES)).toEqual([]);
  });

  it('looks up roles by id and throws for unknown ids', () => {
    expect(getRole(ROLES, 'backend').title).toBe('Backend Developer');
    expect(() => getRole([], 'backend')).toThrow(/Unknown role/);
    expect(CURATED_ROLES).toHaveLength(DATA_RULES.roleCount);
    expect(CURATED_OPPS.length).toBeGreaterThanOrEqual(DATA_RULES.minOpportunities);
    expect(CURATED_DEMO.profile.name).toBe('Riya');
    expect(getCuratedRole(CURATED_ROLES, 'backend').title).toBe('Backend Developer');
    expect(() => getCuratedRole([], 'backend')).toThrow(/Unknown role/);
  });
});

describe('data loader validation and cross-reference checks', () => {
  it('detects duplicate ids', () => {
    expect(findDuplicates(['a', 'b', 'a', 'c', 'b'])).toEqual(['a', 'b']);
    expect(findDuplicates(['a', 'b', 'c'])).toEqual([]);
  });

  it('rejects malformed roles and cross-reference issues', () => {
    expect(() => loadRoles([])).toThrow();

    const cloned = structuredClone(ROLES) as Role[];
    const firstRole = cloned[0]!;
    const secondRole = cloned[1]!;

    // Duplicate role + missing role
    const dupRoles = structuredClone(ROLES) as Role[];
    dupRoles[1] = { ...dupRoles[1]!, id: firstRole.id };
    expect(findRoleIssues(dupRoles)).toEqual(
      expect.arrayContaining([
        `duplicate role "${firstRole.id}"`,
        `missing role "${secondRole.id}"`,
      ]),
    );
    expect(() => loadRoles(dupRoles)).toThrow(/Invalid roles\.json/);

    // Duplicate project across roles
    const dupProjects = structuredClone(ROLES) as Role[];
    dupProjects[1]!.projects[0] = {
      ...dupProjects[1]!.projects[0]!,
      id: firstRole.projects[0]!.id,
    };
    expect(findRoleIssues(dupProjects)).toContain(
      `duplicate project "${firstRole.projects[0]!.id}"`,
    );

    // Duplicate skill within a role & unknown skill in a project
    const badInternal = structuredClone(ROLES) as Role[];
    badInternal[0]!.skills.push({ ...badInternal[0]!.skills[0]! });
    badInternal[0]!.projects[0]!.skills.push('non-existent-skill');
    const internalIssues = findRoleIssues(badInternal);
    expect(internalIssues).toContain(`backend: duplicate skill "${badInternal[0]!.skills[0]!.id}"`);
    expect(internalIssues).toContain(
      `backend/${badInternal[0]!.projects[0]!.id}: unknown skill "non-existent-skill"`,
    );

    // Mismatched name for shared skill id
    const badNames = structuredClone(ROLES) as Role[];
    const shared = badNames[1]!.skills.find((s) => s.id === 'git')!;
    shared.name = 'Different Git Name';
    expect(findRoleIssues(badNames)).toContain('skill "git" has two names');

    // Non-roadmap.sh source fails zod schema
    const badSource = structuredClone(ROLES) as Role[];
    badSource[0]!.source = 'https://example.com/backend';
    expect(() => loadRoles(badSource)).toThrow(/roadmap\.sh/);
  });

  it('rejects duplicate opportunities and unexpected extra fields', () => {
    const dupOpps = structuredClone(OPPORTUNITIES) as Opportunity[];
    dupOpps[1] = { ...dupOpps[1]!, id: dupOpps[0]!.id };
    expect(findOpportunityIssues(dupOpps)).toContain(`duplicate opportunity "${dupOpps[0]!.id}"`);
    expect(() => loadOpportunities(dupOpps)).toThrow(/Invalid opportunities\.json/);

    const withDate = structuredClone(OPPORTUNITIES) as unknown as Record<string, unknown>[];
    withDate[0] = { ...withDate[0]!, deadline: '2026-04-01' };
    expect(() => loadOpportunities(withDate)).toThrow();
  });

  it('rejects demo student cross-reference mismatches', () => {
    const badDemo = structuredClone(DEMO_STUDENT);
    badDemo.profile.selfRatings['unknown-skill'] = 'learning';
    badDemo.github.readmeRepos.push('ghost-repo');
    badDemo.profile.githubUsername = 'someone-else';
    const issues = findDemoIssues(badDemo, ROLES);
    expect(issues).toContain('self-rating for unknown skill "unknown-skill"');
    expect(issues).toContain('unknown README repo "ghost-repo"');
    expect(issues).toContain('GitHub login mismatch');
    expect(() => loadDemoStudent(badDemo, ROLES)).toThrow(/Invalid demo-student\.json/);

    // Missing role in roles list
    const withoutBackend = ROLES.filter((r) => r.id !== 'backend');
    expect(findDemoIssues(DEMO_STUDENT, withoutBackend)).toContain('unknown target role "backend"');
  });
});
