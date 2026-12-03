/**
 * @module api/explain
 * POST `/api/explain` — generates one short "why this matters" sentence per
 * skill gap using Gemini, with a deterministic fallback from `roles.json`.
 */
import { API } from '../src/config';
import { getRole, ROLES } from '../src/data';
import type { Role } from '../src/data/schemas';
import type { TtlLruCache } from '../src/lib/cache';
import {
  classifyFallbackReason,
  createGeminiClient,
  logAiFallback,
  type GeminiClient,
} from '../src/lib/gemini';
import { createPostHandler, type ApiHandler, type SourcedResponse } from '../src/lib/http';
import { buildExplainPrompt } from '../src/lib/prompts';
import type { SlidingWindowRateLimiter } from '../src/lib/ratelimit';
import { sanitiseModelText } from '../src/lib/sanitise';
import {
  EXPLAIN_GEMINI_SCHEMA,
  ExplainModelResponseSchema,
  ExplainRequestSchema,
  type ExplainRequest,
} from '../src/lib/schemas';

/** One explained skill gap returned by `/api/explain`. */
export interface GapExplanation {
  readonly skillId: string;
  readonly why: string;
}

/** Response payload for `/api/explain`. */
export interface ExplainResponse extends SourcedResponse {
  readonly explanations: readonly GapExplanation[];
}

/** Injectable dependencies for testing `/api/explain`. */
export interface ExplainHandlerDeps {
  readonly getClient?: () => GeminiClient | null;
  readonly cache?: TtlLruCache<ExplainResponse>;
  readonly rateLimiter?: SlidingWindowRateLimiter;
}

/** Deterministic fallback explanation grounded in `roles.json`. */
function fallbackWhy(role: Role, gap: ExplainRequest['gaps'][number]): string {
  const skill = role.skills.find((s) => s.id === gap.skillId);
  const firstLink = skill?.learn[0];
  if (skill && firstLink) {
    return `${skill.name} (priority ${String(skill.weight)}/3) is core to ${role.title} work; start with ${firstLink.title}.`;
  }
  return `${gap.skillName} is a key skill for ${role.title} roles and will strengthen your portfolio evidence.`;
}

/** Builds the complete deterministic fallback response. */
function buildFallback(role: Role, req: ExplainRequest): ExplainResponse {
  return {
    source: 'fallback',
    explanations: req.gaps.map((gap) => ({
      skillId: gap.skillId,
      why: sanitiseModelText(fallbackWhy(role, gap), API.maxExplainChars),
    })),
  };
}

/** Logs a structured fallback warning and returns the deterministic explain fallback. */
function fallbackWithLog(
  role: Role,
  req: ExplainRequest,
  reason: Parameters<typeof logAiFallback>[1],
): ExplainResponse {
  logAiFallback('explain', reason);
  return buildFallback(role, req);
}

/** Executes one `/api/explain` call with deterministic fallback. */
async function executeExplain(
  input: ExplainRequest,
  client: GeminiClient | null,
): Promise<ExplainResponse> {
  const role = getRole(ROLES, input.roleId);
  if (!client) return fallbackWithLog(role, input, 'no_key');
  try {
    const prompt = buildExplainPrompt(role.title, input.gaps);
    const modelOut = await client.generateJson(
      prompt,
      EXPLAIN_GEMINI_SCHEMA,
      ExplainModelResponseSchema,
    );
    const byId = new Map(
      modelOut.explanations.map((item) => [
        item.skillId,
        sanitiseModelText(item.why, API.maxExplainChars),
      ]),
    );
    if (input.gaps.every((g) => !byId.get(g.skillId))) {
      return fallbackWithLog(role, input, 'schema');
    }
    return {
      source: 'ai',
      explanations: input.gaps.map((gap) => {
        const aiWhy = byId.get(gap.skillId) ?? '';
        return {
          skillId: gap.skillId,
          why:
            aiWhy.length > 0
              ? aiWhy
              : sanitiseModelText(fallbackWhy(role, gap), API.maxExplainChars),
        };
      }),
    };
  } catch (error: unknown) {
    return fallbackWithLog(role, input, classifyFallbackReason(error));
  }
}

/** Creates the `/api/explain` HTTP handler. */
export function createExplainHandler(deps: ExplainHandlerDeps = {}): ApiHandler {
  const getClient = deps.getClient ?? (() => createGeminiClient());
  return createPostHandler<ExplainRequest, ExplainResponse>({
    namespace: 'explain',
    schema: ExplainRequestSchema,
    ...(deps.cache ? { cache: deps.cache } : {}),
    ...(deps.rateLimiter ? { rateLimiter: deps.rateLimiter } : {}),
    handler: (input) => executeExplain(input, getClient()),
  });
}

export default createExplainHandler();
