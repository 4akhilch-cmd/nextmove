/**
 * @module core/planner
 * Builds a deterministic weekly plan of 3-5 tasks from the student's hours
 * budget, mixing learn (top gaps), build (project milestone) and apply
 * (nearest opportunity). Also re-scales project milestones to fit the budget.
 */
import { GAP, ICS, MINUTES_PER_HOUR, PLANNER, REROUTE } from '../config';
import type { Milestone, Opportunity, Project, Role } from '../data/schemas';
import { addDays, startOfWeek } from './dates';
import type { SkillAssessment } from './gap';
import { formatUsualMonths } from './match';

/** Weekly task categories (SPEC section 1, screen 6). */
export type TaskCategory = 'learn' | 'build' | 'apply';

/** One scheduled task in the student's weekly plan. */
export interface WeeklyTask {
  readonly id: string;
  readonly category: TaskCategory;
  readonly title: string;
  readonly detail: string;
  readonly minutes: number;
  readonly scheduledDate: string;
  readonly done: boolean;
  readonly resourceUrl?: string;
}

/** A complete weekly plan produced by the rules engine. */
export interface WeeklyPlan {
  readonly weekNumber: number;
  readonly weekStart: string;
  readonly weekEnd: string;
  readonly totalMinutes: number;
  readonly loadFactor: number;
  readonly learnOnly: boolean;
  readonly tasks: readonly WeeklyTask[];
}

/** Inputs to {@link buildWeeklyPlan}. */
export interface WeeklyPlanInput {
  readonly weekNumber: number;
  readonly weekStart: string;
  readonly weeklyHours: number;
  readonly loadFactor?: number;
  readonly learnOnly?: boolean;
  readonly role: Role;
  readonly topGaps: readonly SkillAssessment[];
  readonly project: Project | null;
  readonly milestoneIndex?: number;
  readonly opportunity: Opportunity | null;
}

/** Completion summary for a list of tasks. */
export interface CompletionStats {
  readonly done: number;
  readonly total: number;
  readonly ratio: number;
  readonly percent: number;
}

interface TaskContent {
  readonly title: string;
  readonly detail: string;
  readonly resourceUrl?: string;
}

/** Rounds a value to the nearest step. */
function roundToStep(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/** Re-scales project milestone hours so one milestone fits a week of build time. */
export function scaleProjectMilestones(
  milestones: readonly Milestone[],
  weeklyHours: number,
): Milestone[] {
  const originalTotal = milestones.reduce((sum, m) => sum + m.hours, 0);
  if (originalTotal <= 0 || milestones.length === 0) return [...milestones];
  const targetTotal = milestones.length * weeklyHours * PLANNER.projectBuildShare;
  return milestones.map((milestone) => {
    const scaled = roundToStep(
      (milestone.hours / originalTotal) * targetTotal,
      PLANNER.milestoneHourStep,
    );
    return {
      title: milestone.title,
      hours: Math.max(PLANNER.milestoneHourStep, scaled),
    };
  });
}

/** Chooses 3-5 tasks from the effective weekly hours budget. */
export function selectTaskCount(effectiveHours: number): number {
  const [low, high] = PLANNER.taskCountHourThresholds;
  if (effectiveHours < low) return PLANNER.minTasks;
  if (effectiveHours < high) return PLANNER.minTasks + 1;
  return PLANNER.maxTasks;
}

/** Picks the ordered task categories for the week. */
function selectCategories(
  count: number,
  learnOnly: boolean,
  hasProject: boolean,
  hasOpportunity: boolean,
): TaskCategory[] {
  if (learnOnly) return Array.from({ length: count }, () => 'learn');
  let applyUsed = 0;
  return PLANNER.slotOrder.slice(0, count).map((slot): TaskCategory => {
    if (slot === 'build' && !hasProject) return 'learn';
    if (slot === 'apply') {
      if (!hasOpportunity || applyUsed >= PLANNER.maxApplyTasks) return 'learn';
      applyUsed += 1;
    }
    return slot;
  });
}

/** Allocates exact weekly minutes across categories using configured weights. */
export function allocateMinutes(
  categories: readonly TaskCategory[],
  totalMinutes: number,
): number[] {
  if (categories.length === 0) return [];
  const weights: number[] = categories.map((c) => PLANNER.categoryWeights[c]);
  const weightSum = weights.reduce((sum, w) => sum + w, 0);
  const raw = weights.map((w) =>
    Math.max(
      PLANNER.minTaskMinutes,
      roundToStep((totalMinutes * w) / weightSum, PLANNER.minuteStep),
    ),
  );
  const diff = totalMinutes - raw.reduce((sum, m) => sum + m, 0);
  const adjustIndex = weights.indexOf(Math.max(...weights));
  return raw.map((minutes, index) =>
    index === adjustIndex ? Math.max(PLANNER.minTaskMinutes, minutes + diff) : minutes,
  );
}

/** Builds deterministic title, detail and link for a learn task. */
function buildLearnContent(
  role: Role,
  topGaps: readonly SkillAssessment[],
  learnIndex: number,
): TaskContent {
  const fallbackSkills = role.skills;
  const gap = topGaps[learnIndex % Math.max(1, topGaps.length)];
  const skill = gap ? gap.skill : fallbackSkills[learnIndex % fallbackSkills.length];
  if (!skill) {
    return {
      title: `Review ${role.title} fundamentals`,
      detail: `Revisit core topics on ${role.source}.`,
      resourceUrl: role.source,
    };
  }
  const resource = skill.learn[0];
  return {
    title: `Study ${skill.name}`,
    detail: resource
      ? `Work through ${resource.title} and take short notes or code snippets.`
      : `Practise core exercises for ${skill.name}.`,
    ...(resource ? { resourceUrl: resource.url } : {}),
  };
}

/** Builds deterministic title and detail for a build task. */
function buildProjectContent(
  project: Project,
  milestoneIndex: number,
  buildIndex: number,
): TaskContent {
  const safeIndex = Math.min(Math.max(0, milestoneIndex), project.milestones.length - 1);
  const milestone = project.milestones[safeIndex];
  const label = milestone ? milestone.title : project.title;
  if (buildIndex === 0) {
    return {
      title: `${project.title}: ${label}`,
      detail: `Work on milestone ${String(safeIndex + 1)} of ${String(project.milestones.length)} and push a commit.`,
    };
  }
  return {
    title: `${project.title}: test and document progress`,
    detail: `Add tests and update the README checklist for "${label}".`,
  };
}

/** Builds deterministic title, detail and link for an apply task. */
function buildApplyContent(opportunity: Opportunity): TaskContent {
  const months = formatUsualMonths(opportunity.usualMonths);
  return {
    title: `Prepare for ${opportunity.name}`,
    detail: `Review eligibility (${opportunity.eligibility}) and usual window (${months}) on ${opportunity.organiser}'s official site.`,
    resourceUrl: opportunity.url,
  };
}

/** Spreads tasks across the week using configured day offsets from Monday. */
function scheduledDateForSlot(weekStart: string, index: number, count: number): string {
  const lastOffsetIndex = ICS.dayOffsets.length - 1;
  const step = Math.floor(lastOffsetIndex / Math.max(1, count - 1));
  const offset = ICS.dayOffsets[Math.min(index * step, lastOffsetIndex)] ?? 0;
  return addDays(weekStart, offset);
}

/** Materialises the ordered task objects from categories and allocated minutes. */
function materializeTasks(
  input: WeeklyPlanInput,
  monday: string,
  categories: readonly TaskCategory[],
  minutesList: readonly number[],
): WeeklyTask[] {
  let learnCount = 0;
  let buildCount = 0;
  return categories.map((category, index) => {
    const content =
      category === 'build' && input.project !== null
        ? buildProjectContent(input.project, input.milestoneIndex ?? 0, buildCount++)
        : category === 'apply' && input.opportunity !== null
          ? buildApplyContent(input.opportunity)
          : buildLearnContent(input.role, input.topGaps, learnCount++);
    return {
      id: `w${String(input.weekNumber)}-t${String(index + 1)}-${category}`,
      category,
      title: content.title,
      detail: content.detail,
      minutes: minutesList[index] ?? PLANNER.minTaskMinutes,
      scheduledDate: scheduledDateForSlot(monday, index, categories.length),
      done: false,
      ...(content.resourceUrl ? { resourceUrl: content.resourceUrl } : {}),
    };
  });
}

/** Builds a deterministic weekly plan of 3-5 tasks from the student's budget and context. */
export function buildWeeklyPlan(input: WeeklyPlanInput): WeeklyPlan {
  const loadFactor = input.loadFactor ?? REROUTE.defaultLoadFactor;
  const learnOnly = input.learnOnly ?? false;
  const monday = startOfWeek(input.weekStart);
  const rawMinutes = roundToStep(
    input.weeklyHours * loadFactor * MINUTES_PER_HOUR,
    PLANNER.minuteStep,
  );
  const totalMinutes = Math.max(PLANNER.minWeekMinutes, rawMinutes);
  const taskCount = selectTaskCount(totalMinutes / MINUTES_PER_HOUR);
  const categories = selectCategories(
    taskCount,
    learnOnly,
    input.project !== null,
    input.opportunity !== null,
  );
  const tasks = materializeTasks(
    input,
    monday,
    categories,
    allocateMinutes(categories, totalMinutes),
  );
  return {
    weekNumber: input.weekNumber,
    weekStart: monday,
    weekEnd: addDays(monday, ICS.dayOffsets.length - 1),
    totalMinutes: tasks.reduce((sum, t) => sum + t.minutes, 0),
    loadFactor,
    learnOnly,
    tasks,
  };
}

/** Computes task completion count, ratio [0, 1] and rounded percentage. */
export function planCompletion(tasks: readonly Pick<WeeklyTask, 'done'>[]): CompletionStats {
  const total = tasks.length;
  if (total === 0) return { done: 0, total: 0, ratio: 0, percent: 0 };
  const done = tasks.filter((t) => t.done).length;
  const ratio = done / total;
  return { done, total, ratio, percent: Math.round(ratio * GAP.percent) };
}
