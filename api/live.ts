/**
 * @module api/live
 * POST `/api/live` — uses Gemini Grounding with Google Search to find up to 5
 * current opportunities, each backed by a verified HTTPS source URL from
 * `groundingMetadata` (two-step grounded search + JSON formatting per SPEC
 * section 3). Falls back cleanly so the UI shows the curated radar only.
 */
import { API } from '../src/config';
import { getRole, ROLES } from '../src/data';
import type { TtlLruCache } from '../src/lib/cache';
import {
  classifyFallbackReason,
  createGeminiClient,
  logAiFallback,
  type GeminiClient,
  type GroundedSource,
} from '../src/lib/gemini';
import { createPostHandler, type ApiHandler, type SourcedResponse } from '../src/lib/http';
import { buildLiveFormatPrompt, buildLiveSearchPrompt } from '../src/lib/prompts';
import type { SlidingWindowRateLimiter } from '../src/lib/ratelimit';
import { sanitiseModelText } from '../src/lib/sanitise';
import {
  LIVE_GEMINI_SCHEMA,
  LiveModelResponseSchema,
  LiveRequestSchema,
  type LiveRequest,
} from '../src/lib/schemas';

/** One grounded live-search opportunity with its verified source URL. */
export interface LiveOpportunityResult {
  readonly title: string;
  readonly summary: string;
  readonly sourceUrl: string;
  readonly sourceLabel: string;
  readonly label: string;
}

/** Response payload for `/api/live`. */
export interface LiveResponse extends SourcedResponse {
  readonly results: readonly LiveOpportunityResult[];
  readonly notice?: string;
}

/** Injectable dependencies for testing `/api/live`. */
export interface LiveHandlerDeps {
  readonly getClient?: () => GeminiClient | null;
  readonly cache?: TtlLruCache<LiveResponse>;
  readonly rateLimiter?: SlidingWindowRateLimiter;
}

const FALLBACK_RESPONSE: LiveResponse = {
  source: 'fallback',
  results: [],
  notice: 'Live search is unavailable right now. Showing the curated radar only.',
};

/** Maps structured model results strictly onto verified grounding sources (max 5). */
function bindVerifiedSources(
  items: ReturnType<typeof LiveModelResponseSchema.parse>['results'],
  sources: readonly GroundedSource[],
): LiveOpportunityResult[] {
  const seenUrls = new Set<string>();
  const bound: LiveOpportunityResult[] = [];
  for (const item of items) {
    const source = sources[item.sourceIndex];
    if (!source || seenUrls.has(source.uri)) continue;
    const title = sanitiseModelText(item.title, API.maxTaskTitleChars);
    const summary = sanitiseModelText(item.summary, API.maxSummaryChars);
    if (!title || !summary) continue;
    seenUrls.add(source.uri);
    bound.push({
      title,
      summary,
      sourceUrl: source.uri,
      sourceLabel: source.title,
      label: API.liveResultDisclaimer,
    });
    if (bound.length >= API.maxLiveResults) break;
  }
  return bound;
}

/** Creates the `/api/live` HTTP handler. */
export function createLiveHandler(deps: LiveHandlerDeps = {}): ApiHandler {
  const getClient = deps.getClient ?? (() => createGeminiClient());
  return createPostHandler<LiveRequest, LiveResponse>({
    namespace: 'live',
    schema: LiveRequestSchema,
    ...(deps.cache ? { cache: deps.cache } : {}),
    ...(deps.rateLimiter ? { rateLimiter: deps.rateLimiter } : {}),
    handler: async (input) => {
      const role = getRole(ROLES, input.roleId);
      const client = getClient();
      if (!client) {
        logAiFallback('live', 'no_key');
        return FALLBACK_RESPONSE;
      }
      try {
        const grounded = await client.generateGroundedSearch(
          buildLiveSearchPrompt(role.title, input),
        );
        if (!grounded.text || grounded.sources.length === 0) {
          logAiFallback('live', 'schema');
          return FALLBACK_RESPONSE;
        }
        const formatted = await client.generateJson(
          buildLiveFormatPrompt(grounded.text, grounded.sources),
          LIVE_GEMINI_SCHEMA,
          LiveModelResponseSchema,
        );
        const results = bindVerifiedSources(formatted.results, grounded.sources);
        if (results.length === 0) {
          logAiFallback('live', 'schema');
          return FALLBACK_RESPONSE;
        }
        return { source: 'ai', results };
      } catch (error: unknown) {
        logAiFallback('live', classifyFallbackReason(error));
        return FALLBACK_RESPONSE;
      }
    },
  });
}

export default createLiveHandler();
