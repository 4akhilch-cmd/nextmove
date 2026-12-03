import { describe, expect, it } from 'vitest';
import { analyzeSkillGap } from '../../src/core/gap';
import { buildEvidenceProfile } from '../../src/core/github';
import {
  allocateMinutes,
  buildWeeklyPlan,
  planCompletion,
  scaleProjectMilestones,
  selectTaskCount,
} from '../../src/core/planner';
import { DEMO_STUDENT, OPPORTUNITIES, ROLES, getRole } from '../../src/data';
import type { Role } from '../../src/data/schemas';

const backendRole = getRole(ROLES, 'backend');
const demoEvidence = buildEvidenceProfile({
  user: DEMO_STUDENT.github.user,
  repos: DEMO_STUDENT.github.repos,
  readmeRepos: DEMO_STUDENT.github.readmeRepos,
  now: new Date(DEMO_STUDENT.github.capturedAt),
});
const demoGap = analyzeSkillGap(backendRole, demoEvidence, DEMO_STUDENT.profile.selfRatings);
const sampleProject = backendRole.projects[0]!;
const sampleOpportunity = OPPORTUNITIES[0]!;

describe('scaleProjectMilestones', () => {
  it('re-scales milestones proportionally to weekly hours and enforces 0.5h minimum', () => {
    const scaled = scaleProjectMilestones(sampleProject.milestones, 8);
    expect(scaled).toHaveLength(4);
    // Target total = 4 * 8 * 0.5 = 16 hours
    const total = scaled.reduce((sum, m) => sum + m.hours, 0);
    expect(total).toBeCloseTo(16, 0);
    for (const m of scaled) {
      expect(m.hours * 2).toBe(Math.round(m.hours * 2));
      expect(m.hours).toBeGreaterThanOrEqual(0.5);
    }

    const tiny = scaleProjectMilestones([{ title: 'Tiny', hours: 1 }], 0.1);
    expect(tiny[0]!.hours).toBe(0.5);

    expect(scaleProjectMilestones([], 8)).toEqual([]);
  });
});

describe('selectTaskCount and allocateMinutes', () => {
  it('picks 3, 4 or 5 tasks depending on weekly hours', () => {
    expect(selectTaskCount(2)).toBe(3);
    expect(selectTaskCount(3.9)).toBe(3);
    expect(selectTaskCount(4)).toBe(4);
    expect(selectTaskCount(9.5)).toBe(4);
    expect(selectTaskCount(10)).toBe(5);
    expect(selectTaskCount(25)).toBe(5);
  });

  it('allocates exact total minutes with at least 15 minutes per task', () => {
    expect(allocateMinutes([], 120)).toEqual([]);
    for (const total of [60, 120, 210, 480, 720, 1200]) {
      const cats = ['learn', 'build', 'apply', 'learn'] as const;
      const mins = allocateMinutes(cats, total);
      expect(mins.reduce((s, m) => s + m, 0)).toBe(total);
      expect(mins.every((m) => m >= 15)).toBe(true);
    }
  });
});

describe('buildWeeklyPlan', () => {
  it('builds a 4-task mixed plan for 8 hours and normalises weekStart to Monday', () => {
    const plan = buildWeeklyPlan({
      weekNumber: 1,
      weekStart: '2026-12-03', // Thursday
      weeklyHours: 8,
      role: backendRole,
      topGaps: demoGap.topGaps,
      project: sampleProject,
      milestoneIndex: 0,
      opportunity: sampleOpportunity,
    });

    expect(plan.weekStart).toBe('2026-11-30');
    expect(plan.weekEnd).toBe('2026-12-06');
    expect(plan.tasks).toHaveLength(4);
    expect(plan.tasks.map((t) => t.category)).toEqual(['learn', 'build', 'apply', 'learn']);
    expect(plan.totalMinutes).toBe(480);
    expect(plan.tasks.reduce((s, t) => s + t.minutes, 0)).toBe(plan.totalMinutes);
    expect(plan.tasks[0]!.id).toBe('w1-t1-learn');
    expect(plan.tasks[1]!.title).toContain(sampleProject.title);
    expect(plan.tasks[2]!.title).toContain(sampleOpportunity.name);
    expect(plan.tasks[2]!.resourceUrl).toBe(sampleOpportunity.url);
  });

  it('builds a 5-task plan with two distinct build tasks for 12 hours', () => {
    const plan = buildWeeklyPlan({
      weekNumber: 2,
      weekStart: '2026-12-07',
      weeklyHours: 12,
      role: backendRole,
      topGaps: demoGap.topGaps,
      project: sampleProject,
      milestoneIndex: 1,
      opportunity: sampleOpportunity,
    });
    expect(plan.tasks).toHaveLength(5);
    expect(plan.tasks.map((t) => t.category)).toEqual([
      'learn',
      'build',
      'apply',
      'learn',
      'build',
    ]);
    expect(plan.tasks[1]!.title).not.toBe(plan.tasks[4]!.title);
    expect(plan.tasks[4]!.title).toContain('test and document');
    expect(plan.totalMinutes).toBe(720);
  });

  it('supports exam learn-only mode and falls back when project, opportunity, or gaps are absent', () => {
    const examPlan = buildWeeklyPlan({
      weekNumber: 3,
      weekStart: '2026-12-14',
      weeklyHours: 8,
      loadFactor: 0.5,
      learnOnly: true,
      role: backendRole,
      topGaps: demoGap.topGaps,
      project: sampleProject,
      opportunity: sampleOpportunity,
    });
    expect(examPlan.learnOnly).toBe(true);
    expect(examPlan.tasks.every((t) => t.category === 'learn')).toBe(true);
    expect(examPlan.totalMinutes).toBe(240);

    const noProjectOrOpp = buildWeeklyPlan({
      weekNumber: 4,
      weekStart: '2026-12-21',
      weeklyHours: 2,
      loadFactor: 0.3, // clamped to minWeekMinutes (60)
      role: backendRole,
      topGaps: [],
      project: null,
      opportunity: null,
    });
    expect(noProjectOrOpp.totalMinutes).toBe(60);
    expect(noProjectOrOpp.tasks).toHaveLength(3);
    expect(noProjectOrOpp.tasks.every((t) => t.category === 'learn')).toBe(true);

    // Defensive fallbacks: empty role skills and skill without learn links
    const bareRole: Role = { ...backendRole, skills: [] };
    const barePlan = buildWeeklyPlan({
      weekNumber: 5,
      weekStart: '2026-12-28',
      weeklyHours: 3,
      role: bareRole,
      topGaps: [],
      project: { ...sampleProject, milestones: [] },
      milestoneIndex: 99,
      opportunity: null,
    });
    expect(barePlan.tasks[0]!.resourceUrl).toBe(bareRole.source);
    expect(barePlan.tasks[1]!.title).toContain(sampleProject.title);

    const noLearnRole: Role = {
      ...backendRole,
      skills: [{ ...backendRole.skills[0]!, learn: [] }],
    };
    const noLearnPlan = buildWeeklyPlan({
      weekNumber: 6,
      weekStart: '2026-12-28',
      weeklyHours: 3,
      role: noLearnRole,
      topGaps: [],
      project: null,
      opportunity: null,
    });
    expect(noLearnPlan.tasks[0]!.resourceUrl).toBeUndefined();
  });

  it('computes planCompletion stats including empty task lists', () => {
    expect(planCompletion([])).toEqual({ done: 0, total: 0, ratio: 0, percent: 0 });
    expect(planCompletion([{ done: true }, { done: false }, { done: true }])).toEqual({
      done: 2,
      total: 3,
      ratio: 2 / 3,
      percent: 67,
    });
  });
});
