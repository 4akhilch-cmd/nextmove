/**
 * @module api/week
 * POST `/api/week` — rewrites weekly task titles and details to be specific
 * and encouraging. Rules strictly preserve task count, order, IDs, categories
 * and minute estimates after the model call (SPEC section 1, screen 6).
 */
import { API } from '../src/config';
import { getRole, ROLES } from '../src/data';
import type { TtlLruCache } from '../src/lib/cache';
import {
  classifyFallbackReason,
  createGeminiClient,
  logAiFallback,
  type GeminiClient,
} from '../src/lib/gemini';
import { createPostHandler, type ApiHandler, type SourcedResponse } from '../src/lib/http';
import { buildWeekPrompt } from '../src/lib/prompts';
import type { SlidingWindowRateLimiter } from '../src/lib/ratelimit';
import { sanitiseModelText } from '../src/lib/sanitise';
import {
  WEEK_GEMINI_SCHEMA,
  WeekModelResponseSchema,
  WeekRequestSchema,
  type WeekRequest,
} from '../src/lib/schemas';

/** One weekly task returned by `/api/week`. */
export type PolishedWeekTask = WeekRequest['tasks'][number];

/** Response payload for `/api/week`. */
export interface WeekResponse extends SourcedResponse {
  readonly tasks: readonly PolishedWeekTask[];
}

/** Injectable dependencies for testing `/api/week`. */
export interface WeekHandlerDeps {
  readonly getClient?: () => GeminiClient | null;
  readonly cache?: TtlLruCache<WeekResponse>;
  readonly rateLimiter?: SlidingWindowRateLimiter;
}

/** Reconstructs tasks strictly from input counts, categories and minutes using AI wording. */
function applyPolishedWording(
  original: WeekRequest['tasks'],
  rewritten: ReturnType<typeof WeekModelResponseSchema.parse>['tasks'],
): PolishedWeekTask[] | null {
  const byId = new Map(rewritten.map((t) => [t.id, t]));
  const result: PolishedWeekTask[] = [];
  for (const task of original) {
    const match = byId.get(task.id);
    if (!match) return null;
    const title = sanitiseModelText(match.title, API.maxTaskTitleChars);
    const detail = sanitiseModelText(match.detail, API.maxTaskDetailChars);
    if (!title || !detail) return null;
    result.push({
      id: task.id,
      category: task.category,
      minutes: task.minutes,
      title,
      detail,
    });
  }
  return result;
}

/** Creates the `/api/week` HTTP handler. */
export function createWeekHandler(deps: WeekHandlerDeps = {}): ApiHandler {
  const getClient = deps.getClient ?? (() => createGeminiClient());
  return createPostHandler<WeekRequest, WeekResponse>({
    namespace: 'week',
    schema: WeekRequestSchema,
    ...(deps.cache ? { cache: deps.cache } : {}),
    ...(deps.rateLimiter ? { rateLimiter: deps.rateLimiter } : {}),
    handler: async (input) => {
      const role = getRole(ROLES, input.roleId);
      const client = getClient();
      if (!client) {
        logAiFallback('week', 'no_key');
        return { source: 'fallback', tasks: input.tasks };
      }
      try {
        const modelOut = await client.generateJson(
          buildWeekPrompt(role.title, input),
          WEEK_GEMINI_SCHEMA,
          WeekModelResponseSchema,
        );
        const tasks = applyPolishedWording(input.tasks, modelOut.tasks);
        if (!tasks) {
          logAiFallback('week', 'schema');
          return { source: 'fallback', tasks: input.tasks };
        }
        return { source: 'ai', tasks };
      } catch (error: unknown) {
        logAiFallback('week', classifyFallbackReason(error));
        return { source: 'fallback', tasks: input.tasks };
      }
    },
  });
}

export default createWeekHandler();
