import { describe, expect, it } from 'vitest';
import {
  blendMatchScore,
  formatUsualMonths,
  rankOpportunities,
  rankProjects,
} from '../../src/core/match';
import { OPPORTUNITIES, ROLES, getRole } from '../../src/data';
import type { Opportunity, Project } from '../../src/data/schemas';

describe('formatUsualMonths', () => {
  it('formats year-round, sorted months, and deduplicates', () => {
    expect(formatUsualMonths([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).toBe('Year-round');
    expect(formatUsualMonths([10, 8, 9, 8])).toBe('August, September, October');
    expect(formatUsualMonths([99])).toBe('99');
  });
});

describe('rankOpportunities', () => {
  it('filters by year eligibility by default and can include ineligible when requested', () => {
    const year2Only = rankOpportunities(OPPORTUNITIES, {
      year: 2,
      targetRole: 'backend',
      interests: ['open-source', 'apis'],
      currentMonth: 3,
    });
    expect(year2Only.every((item) => item.eligible)).toBe(true);
    expect(year2Only.some((i) => i.opportunity.id === 'reliance-foundation-ug-scholarship')).toBe(
      false,
    );
    expect(year2Only.some((i) => i.opportunity.id === 'google-step')).toBe(true);

    const includeAll = rankOpportunities(OPPORTUNITIES, {
      year: 3,
      targetRole: 'backend',
      interests: ['open-source'],
      currentMonth: 3,
      eligibleOnly: false,
    });
    const step = includeAll.find((i) => i.opportunity.id === 'google-step')!;
    expect(step.eligible).toBe(false);
    expect(step.fitReasons).toContain('Not open to Year 3');
    // Eligible items always rank ahead of ineligible ones
    const firstIneligible = includeAll.findIndex((i) => !i.eligible);
    expect(firstIneligible).toBeGreaterThan(0);
    expect(includeAll.slice(firstIneligible).every((i) => !i.eligible)).toBe(true);
  });

  it('filters by opportunity type and ranks by role, interest overlap, timing and name', () => {
    const hackathons = rankOpportunities(OPPORTUNITIES, {
      year: 2,
      targetRole: 'backend',
      interests: ['hackathons', 'social-impact'],
      currentMonth: 8,
      types: ['hackathon'],
    });
    expect(hackathons.length).toBeGreaterThan(0);
    expect(hackathons.every((i) => i.opportunity.type === 'hackathon')).toBe(true);
    expect(hackathons[0]!.opportunity.id).toBe('smart-india-hackathon');
    expect(hackathons[0]!.fitReasons).toContain('Usually opens this month');

    // Timing phrases: next month vs N months ahead
    const synthetic: Opportunity[] = [
      {
        id: 'opp-b',
        name: 'Beta Hack',
        organiser: 'Org',
        type: 'hackathon',
        eligibility: 'All',
        eligibleYears: [2],
        usualMonths: [6],
        roles: ['backend'],
        tags: ['apis'],
        url: 'https://example.com/b',
      },
      {
        id: 'opp-a',
        name: 'Alpha Hack',
        organiser: 'Org',
        type: 'hackathon',
        eligibility: 'All',
        eligibleYears: [2],
        usualMonths: [6],
        roles: ['backend'],
        tags: ['apis'],
        url: 'https://example.com/a',
      },
      {
        id: 'opp-next',
        name: 'Next Month Hack',
        organiser: 'Org',
        type: 'hackathon',
        eligibility: 'All',
        eligibleYears: [2],
        usualMonths: [4],
        roles: ['backend'],
        tags: ['apis'],
        url: 'https://example.com/next',
      },
      {
        id: 'opp-other',
        name: 'Other Role',
        organiser: 'Org',
        type: 'hackathon',
        eligibility: 'All',
        eligibleYears: [2],
        usualMonths: [3],
        roles: ['android'],
        tags: [],
        url: 'https://example.com/other',
      },
    ];
    const ranked = rankOpportunities(synthetic, {
      year: 2,
      targetRole: 'backend',
      interests: ['apis'],
      currentMonth: 3,
      types: [],
    });
    expect(ranked.map((r) => r.opportunity.id)).toEqual([
      'opp-next',
      'opp-a',
      'opp-b',
      'opp-other',
    ]);
    expect(ranked[0]!.fitReasons).toContain('Usually opens next month');
    expect(ranked[1]!.fitReasons).toContain('Usually opens in 3 months');
    expect(ranked[3]!.score).toBe(0);
  });
});

describe('rankProjects and blendMatchScore', () => {
  const backendProjects = getRole(ROLES, 'backend').projects;

  it('ranks projects that close top gaps and match interests highest', () => {
    const ranked = rankProjects(backendProjects, {
      gapSkillIds: ['rest-apis', 'sql-databases', 'testing', 'auth-security', 'docker'],
      topGapIds: ['testing', 'auth-security', 'docker'],
      interests: ['open-source', 'apis'],
    });
    expect(ranked[0]!.project.id).toBe('backend-issue-triage-bot');
    expect(ranked[0]!.coveredTopGapIds).toEqual(['auth-security', 'testing', 'docker']);
    expect(ranked[0]!.score).toBe(1);
  });

  it('handles empty topGaps, empty all-gaps, and tie-breaking by total gap coverage and title', () => {
    const withOnlyAllGaps = rankProjects(backendProjects, {
      gapSkillIds: ['system-design'],
      topGapIds: [],
      interests: [],
    });
    expect(withOnlyAllGaps[0]!.project.id).toBe('backend-url-shortener');

    const fullyReady = rankProjects(backendProjects, {
      gapSkillIds: [],
      topGapIds: [],
      interests: [],
    });
    expect(fullyReady.every((p) => p.score === 0.7)).toBe(true);

    const synthetic: Project[] = [
      { ...backendProjects[0]!, id: 'p-z', title: 'Zeta', skills: ['testing'], tags: [] },
      { ...backendProjects[0]!, id: 'p-a', title: 'Alpha', skills: ['testing'], tags: [] },
      {
        ...backendProjects[0]!,
        id: 'p-more',
        title: 'More Gaps',
        skills: ['testing', 'docker'],
        tags: [],
      },
    ];
    const tied = rankProjects(synthetic, {
      gapSkillIds: ['testing', 'docker'],
      topGapIds: ['testing'],
      interests: [],
    });
    expect(tied.map((p) => p.project.id)).toEqual(['p-more', 'p-a', 'p-z']);
  });

  it('blends rule score (70%) and embedding score (30%) with clamping', () => {
    expect(blendMatchScore(1, 0)).toBe(0.7);
    expect(blendMatchScore(0, 1)).toBe(0.3);
    expect(blendMatchScore(0.8, 0.5)).toBe(0.71);
    expect(blendMatchScore(2, -1)).toBe(0.7);
  });
});
