/**
 * @module api/match
 * POST `/api/match` — blends deterministic rule scores (70%) with Gemini
 * embedding cosine similarity (30%) for curated opportunities and role
 * projects, with per-text embedding caching and rule-only fallback (SPEC
 * section 3).
 */
import {
  blendMatchScore,
  rankOpportunities,
  rankProjects,
  type RankedOpportunity,
  type RankedProject,
} from '../src/core/match';
import { getRole, OPPORTUNITIES, ROLES } from '../src/data';
import type { Opportunity, Project, Role } from '../src/data/schemas';
import { hashCacheKey, TtlLruCache } from '../src/lib/cache';
import {
  classifyFallbackReason,
  cosineSimilarity,
  createGeminiClient,
  logAiFallback,
  normaliseCosine,
  type GeminiClient,
} from '../src/lib/gemini';
import { createPostHandler, type ApiHandler, type SourcedResponse } from '../src/lib/http';
import type { SlidingWindowRateLimiter } from '../src/lib/ratelimit';
import { sanitiseStudentText } from '../src/lib/sanitise';
import { MatchRequestSchema, type MatchRequest } from '../src/lib/schemas';

/** Ranked opportunity summary returned by `/api/match`. */
export interface MatchedOpportunityItem {
  readonly id: string;
  readonly eligible: boolean;
  readonly monthsAhead: number;
  readonly ruleScore: number;
  readonly score: number;
}

/** Ranked project summary returned by `/api/match`. */
export interface MatchedProjectItem {
  readonly id: string;
  readonly coveredGapIds: readonly string[];
  readonly ruleScore: number;
  readonly score: number;
}

/** Response payload for `/api/match`. */
export interface MatchResponse extends SourcedResponse {
  readonly opportunities: readonly MatchedOpportunityItem[];
  readonly projects: readonly MatchedProjectItem[];
}

/** Injectable dependencies for testing `/api/match`. */
export interface MatchHandlerDeps {
  readonly getClient?: () => GeminiClient | null;
  readonly cache?: TtlLruCache<MatchResponse>;
  readonly embeddingCache?: TtlLruCache<number[]>;
  readonly rateLimiter?: SlidingWindowRateLimiter;
}

/** Describes a student query for semantic embedding. */
function buildStudentQueryText(role: Role, input: MatchRequest): string {
  const topics = (input.repoTopics ?? []).map((t) => sanitiseStudentText(t, 50)).filter(Boolean);
  return [
    `Target role: ${role.title}.`,
    input.interests.length > 0 ? `Interests: ${input.interests.join(', ')}.` : '',
    topics.length > 0 ? `Repository topics: ${topics.join(', ')}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/** Describes an opportunity for semantic embedding. */
function opportunityText(opp: Opportunity): string {
  return `${opp.name} (${opp.type}) by ${opp.organiser}. Roles: ${opp.roles.join(', ')}. Tags: ${opp.tags.join(', ')}.`;
}

/** Describes a project for semantic embedding. */
function projectText(project: Project): string {
  return `${project.title}: ${project.pitch} Skills: ${project.skills.join(', ')}. Tags: ${project.tags.join(', ')}.`;
}

/** Embeds a list of texts using the cache for hits and a single batched call for misses. */
async function getEmbeddings(
  client: GeminiClient,
  texts: readonly string[],
  embeddingCache: TtlLruCache<number[]>,
): Promise<number[][]> {
  const keys = texts.map((text) => hashCacheKey(`embed:${client.embedModel}`, text));
  const resolved: (number[] | undefined)[] = keys.map((key) => embeddingCache.get(key));
  const missingIndices: number[] = [];
  const missingTexts: string[] = [];
  for (let i = 0; i < texts.length; i += 1) {
    if (resolved[i] === undefined) {
      missingIndices.push(i);
      missingTexts.push(texts[i] ?? '');
    }
  }
  if (missingTexts.length > 0) {
    const fresh = await client.embedTexts(missingTexts);
    for (let j = 0; j < missingIndices.length; j += 1) {
      const idx = missingIndices[j];
      const vec = fresh[j];
      const key = idx !== undefined ? keys[idx] : undefined;
      if (idx !== undefined && vec !== undefined && key !== undefined) {
        embeddingCache.set(key, vec);
        resolved[idx] = vec;
      }
    }
  }
  return resolved.map((vec) => vec ?? []);
}

/** Maps rule-only rankings into the response shape. */
function ruleOnlyResponse(
  opps: readonly RankedOpportunity[],
  projects: readonly RankedProject[],
): MatchResponse {
  return {
    source: 'fallback',
    opportunities: opps.map((o) => ({
      id: o.opportunity.id,
      eligible: o.eligible,
      monthsAhead: o.monthsAhead,
      ruleScore: o.score,
      score: o.score,
    })),
    projects: projects.map((p) => ({
      id: p.project.id,
      coveredGapIds: p.coveredGapIds,
      ruleScore: p.score,
      score: p.score,
    })),
  };
}

/** Blends opportunity rule scores (70%) with embedding similarity (30%) and re-sorts. */
function blendOpportunities(
  opps: readonly RankedOpportunity[],
  queryVec: readonly number[],
  oppVecs: readonly (readonly number[])[],
): MatchedOpportunityItem[] {
  return opps
    .map((o, i) => ({
      item: {
        id: o.opportunity.id,
        eligible: o.eligible,
        monthsAhead: o.monthsAhead,
        ruleScore: o.score,
        score: blendMatchScore(
          o.score,
          normaliseCosine(cosineSimilarity(queryVec, oppVecs[i] ?? [])),
        ),
      },
      name: o.opportunity.name,
    }))
    .sort(
      (a, b) =>
        Number(b.item.eligible) - Number(a.item.eligible) ||
        b.item.score - a.item.score ||
        a.item.monthsAhead - b.item.monthsAhead ||
        a.name.localeCompare(b.name),
    )
    .map((entry) => entry.item);
}

/** Blends project rule scores (70%) with embedding similarity (30%) and re-sorts. */
function blendProjects(
  projects: readonly RankedProject[],
  queryVec: readonly number[],
  projVecs: readonly (readonly number[])[],
): MatchedProjectItem[] {
  return projects
    .map((p, i) => ({
      item: {
        id: p.project.id,
        coveredGapIds: p.coveredGapIds,
        ruleScore: p.score,
        score: blendMatchScore(
          p.score,
          normaliseCosine(cosineSimilarity(queryVec, projVecs[i] ?? [])),
        ),
      },
      title: p.project.title,
    }))
    .sort(
      (a, b) =>
        b.item.score - a.item.score ||
        b.item.coveredGapIds.length - a.item.coveredGapIds.length ||
        a.title.localeCompare(b.title),
    )
    .map((entry) => entry.item);
}

/** Logs a structured fallback warning and returns rule-only rankings. */
function ruleOnlyWithLog(
  opps: readonly RankedOpportunity[],
  projects: readonly RankedProject[],
  reason: Parameters<typeof logAiFallback>[1],
): MatchResponse {
  logAiFallback('match', reason);
  return ruleOnlyResponse(opps, projects);
}

/** Computes blended rankings for one validated `/api/match` request. */
async function executeMatch(
  input: MatchRequest,
  client: GeminiClient | null,
  embeddingCache: TtlLruCache<number[]>,
): Promise<MatchResponse> {
  const role = getRole(ROLES, input.roleId);
  const opps = rankOpportunities(OPPORTUNITIES, {
    year: input.year,
    targetRole: input.roleId,
    interests: input.interests,
    currentMonth: input.currentMonth,
    ...(input.eligibleOnly !== undefined ? { eligibleOnly: input.eligibleOnly } : {}),
  });
  const projects = rankProjects(role.projects, {
    gapSkillIds: input.gapSkillIds ?? [],
    topGapIds: input.topGapIds ?? [],
    interests: input.interests,
  });
  if (!client) return ruleOnlyWithLog(opps, projects, 'no_key');
  try {
    const texts = [
      buildStudentQueryText(role, input),
      ...opps.map((o) => opportunityText(o.opportunity)),
      ...projects.map((p) => projectText(p.project)),
    ];
    const vectors = await getEmbeddings(client, texts, embeddingCache);
    const queryVec = vectors[0] ?? [];
    const oppVecs = vectors.slice(1, 1 + opps.length);
    const projVecs = vectors.slice(1 + opps.length);
    return {
      source: 'ai',
      opportunities: blendOpportunities(opps, queryVec, oppVecs),
      projects: blendProjects(projects, queryVec, projVecs),
    };
  } catch (error: unknown) {
    return ruleOnlyWithLog(opps, projects, classifyFallbackReason(error));
  }
}

/** Creates the `/api/match` HTTP handler. */
export function createMatchHandler(deps: MatchHandlerDeps = {}): ApiHandler {
  const getClient = deps.getClient ?? (() => createGeminiClient());
  const embeddingCache = deps.embeddingCache ?? new TtlLruCache<number[]>();
  return createPostHandler<MatchRequest, MatchResponse>({
    namespace: 'match',
    schema: MatchRequestSchema,
    ...(deps.cache ? { cache: deps.cache } : {}),
    ...(deps.rateLimiter ? { rateLimiter: deps.rateLimiter } : {}),
    handler: (input) => executeMatch(input, getClient(), embeddingCache),
  });
}

export default createMatchHandler();
