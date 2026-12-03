/**
 * @module api/projects
 * POST `/api/projects` — asks Gemini for 3 tailored portfolio project ideas,
 * post-filters every project's skills to the role's valid skill IDs, and
 * re-scales all 4 milestone hour estimates via `scaleProjectMilestones`.
 * Falls back to the 3 curated projects in `roles.json`.
 */
import { API } from '../src/config';
import { rankProjects } from '../src/core/match';
import { scaleProjectMilestones } from '../src/core/planner';
import { getRole, ROLES } from '../src/data';
import type { Project, Role } from '../src/data/schemas';
import type { TtlLruCache } from '../src/lib/cache';
import {
  classifyFallbackReason,
  createGeminiClient,
  logAiFallback,
  type GeminiClient,
} from '../src/lib/gemini';
import { createPostHandler, type ApiHandler, type SourcedResponse } from '../src/lib/http';
import { buildProjectsPrompt } from '../src/lib/prompts';
import type { SlidingWindowRateLimiter } from '../src/lib/ratelimit';
import { sanitiseModelText } from '../src/lib/sanitise';
import {
  PROJECTS_GEMINI_SCHEMA,
  ProjectsModelResponseSchema,
  ProjectsRequestSchema,
  type ProjectsRequest,
} from '../src/lib/schemas';

/** Response payload for `/api/projects`. */
export interface ProjectsResponse extends SourcedResponse {
  readonly projects: readonly Project[];
}

/** Injectable dependencies for testing `/api/projects`. */
export interface ProjectsHandlerDeps {
  readonly getClient?: () => GeminiClient | null;
  readonly cache?: TtlLruCache<ProjectsResponse>;
  readonly rateLimiter?: SlidingWindowRateLimiter;
}

/** Deterministic fallback: curated role projects ranked by gap coverage and re-scaled. */
function buildFallback(role: Role, req: ProjectsRequest): ProjectsResponse {
  const ranked = rankProjects(role.projects, {
    gapSkillIds: req.gapSkillIds ?? req.topGapIds,
    topGapIds: req.topGapIds,
    interests: req.interests,
  });
  return {
    source: 'fallback',
    projects: ranked.map(({ project }) => ({
      ...project,
      milestones: scaleProjectMilestones(project.milestones, req.weeklyHours),
    })),
  };
}

/** Post-filters AI project skills to valid role skill IDs and re-scales milestones by rules. */
function enforceProjectRules(
  role: Role,
  req: ProjectsRequest,
  rawProjects: ReturnType<typeof ProjectsModelResponseSchema.parse>['projects'],
): Project[] | null {
  const allowedSkills = new Set(role.skills.map((s) => s.id));
  const result: Project[] = [];
  for (let i = 0; i < rawProjects.length; i += 1) {
    const item = rawProjects[i];
    if (!item) return null;
    const validSkills = [...new Set(item.skills.filter((id) => allowedSkills.has(id)))];
    if (validSkills.length === 0) return null;
    const title = sanitiseModelText(item.title, API.maxTaskTitleChars);
    const pitch = sanitiseModelText(item.pitch, API.maxSummaryChars);
    const recruiterSees = sanitiseModelText(item.recruiterSees, API.maxSummaryChars);
    const checklist = item.readmeChecklist
      .map((line) => sanitiseModelText(line, API.maxTaskTitleChars))
      .filter((line) => line.length > 0);
    if (!title || !pitch || !recruiterSees || checklist.length < 3) return null;
    const milestones = scaleProjectMilestones(
      item.milestones.map((m) => ({
        title: sanitiseModelText(m.title, API.maxTaskTitleChars) || 'Project milestone',
        hours: m.hours,
      })),
      req.weeklyHours,
    );
    result.push({
      id: `ai-${role.id}-${String(i + 1)}`,
      title,
      pitch,
      skills: validSkills,
      tags: req.interests.slice(0, 3),
      milestones,
      recruiterSees,
      readmeChecklist: checklist,
    });
  }
  return result;
}

/** Creates the `/api/projects` HTTP handler. */
export function createProjectsHandler(deps: ProjectsHandlerDeps = {}): ApiHandler {
  const getClient = deps.getClient ?? (() => createGeminiClient());
  return createPostHandler<ProjectsRequest, ProjectsResponse>({
    namespace: 'projects',
    schema: ProjectsRequestSchema,
    ...(deps.cache ? { cache: deps.cache } : {}),
    ...(deps.rateLimiter ? { rateLimiter: deps.rateLimiter } : {}),
    handler: async (input) => {
      const role = getRole(ROLES, input.roleId);
      const client = getClient();
      if (!client) {
        logAiFallback('projects', 'no_key');
        return buildFallback(role, input);
      }
      try {
        const modelOut = await client.generateJson(
          buildProjectsPrompt(role, input),
          PROJECTS_GEMINI_SCHEMA,
          ProjectsModelResponseSchema,
        );
        const projects = enforceProjectRules(role, input, modelOut.projects);
        if (!projects) {
          logAiFallback('projects', 'schema');
          return buildFallback(role, input);
        }
        return { source: 'ai', projects };
      } catch (error: unknown) {
        logAiFallback('projects', classifyFallbackReason(error));
        return buildFallback(role, input);
      }
    },
  });
}

export default createProjectsHandler();
