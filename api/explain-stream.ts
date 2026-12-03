/**
 * @module api/explain-stream
 * POST `/api/explain-stream` — explains why each top post-Class-10 stream fits
 * the student's RIASEC profile and constraints, with a deterministic fallback
 * built from `src/data/streams.json` (never invents fees, cutoffs or dates).
 */
import { API } from '../src/config';
import { STREAMS } from '../src/data';
import type { TtlLruCache } from '../src/lib/cache';
import {
  classifyFallbackReason,
  createGeminiClient,
  logAiFallback,
  type GeminiClient,
} from '../src/lib/gemini';
import { createPostHandler, type ApiHandler, type SourcedResponse } from '../src/lib/http';
import { buildExplainStreamPrompt } from '../src/lib/prompts';
import type { SlidingWindowRateLimiter } from '../src/lib/ratelimit';
import { sanitiseModelText } from '../src/lib/sanitise';
import {
  EXPLAIN_STREAM_GEMINI_SCHEMA,
  ExplainStreamModelResponseSchema,
  ExplainStreamRequestSchema,
  type ExplainStreamRequest,
} from '../src/lib/schemas';

/** One explained post-Class-10 stream returned by `/api/explain-stream`. */
export interface StreamExplanation {
  readonly streamId: string;
  readonly why: string;
}

/** Response payload for `/api/explain-stream`. */
export interface ExplainStreamResponse extends SourcedResponse {
  readonly explanations: readonly StreamExplanation[];
}

/** Injectable dependencies for testing `/api/explain-stream`. */
export interface ExplainStreamHandlerDeps {
  readonly getClient?: () => GeminiClient | null;
  readonly cache?: TtlLruCache<ExplainStreamResponse>;
  readonly rateLimiter?: SlidingWindowRateLimiter;
}

/** Deterministic fallback explanation grounded strictly in `streams.json`. */
function fallbackStreamWhy(item: ExplainStreamRequest['streams'][number]): string {
  const stream = STREAMS.find((s) => s.id === item.streamId);
  if (stream) {
    const tradeOff = stream.tradeOffs[0] ?? '';
    return `${stream.name} (${String(item.fitPercent)}% rule fit, ${String(stream.durationYears)} yrs) keeps ${stream.routes[0]?.title ?? 'multiple routes'} open. Note: ${tradeOff}`;
  }
  return `${item.name} matched ${String(item.fitPercent)}% on your interests and constraints.`;
}

/** Builds the full deterministic fallback response. */
function buildFallback(req: ExplainStreamRequest): ExplainStreamResponse {
  return {
    source: 'fallback',
    explanations: req.streams.map((item) => ({
      streamId: item.streamId,
      why: sanitiseModelText(fallbackStreamWhy(item), API.maxStreamExplainChars),
    })),
  };
}

/** Logs a structured fallback warning and returns the deterministic stream fallback. */
function fallbackWithLog(
  req: ExplainStreamRequest,
  reason: Parameters<typeof logAiFallback>[1],
): ExplainStreamResponse {
  logAiFallback('explain-stream', reason);
  return buildFallback(req);
}

/** Runs `/api/explain-stream` with Gemini and falls back cleanly on any failure. */
async function executeExplainStream(
  input: ExplainStreamRequest,
  client: GeminiClient | null,
): Promise<ExplainStreamResponse> {
  if (!client) return fallbackWithLog(input, 'no_key');
  try {
    const modelOut = await client.generateJson(
      buildExplainStreamPrompt(input),
      EXPLAIN_STREAM_GEMINI_SCHEMA,
      ExplainStreamModelResponseSchema,
    );
    const byId = new Map(
      modelOut.explanations.map((e) => [
        e.streamId,
        sanitiseModelText(e.why, API.maxStreamExplainChars),
      ]),
    );
    if (input.streams.every((s) => !byId.get(s.streamId))) {
      return fallbackWithLog(input, 'schema');
    }
    return {
      source: 'ai',
      explanations: input.streams.map((item) => {
        const aiWhy = byId.get(item.streamId) ?? '';
        return {
          streamId: item.streamId,
          why:
            aiWhy.length > 0
              ? aiWhy
              : sanitiseModelText(fallbackStreamWhy(item), API.maxStreamExplainChars),
        };
      }),
    };
  } catch (error: unknown) {
    return fallbackWithLog(input, classifyFallbackReason(error));
  }
}

/** Creates the `/api/explain-stream` HTTP handler. */
export function createExplainStreamHandler(deps: ExplainStreamHandlerDeps = {}): ApiHandler {
  const getClient = deps.getClient ?? (() => createGeminiClient());
  return createPostHandler<ExplainStreamRequest, ExplainStreamResponse>({
    namespace: 'explain-stream',
    schema: ExplainStreamRequestSchema,
    ...(deps.cache ? { cache: deps.cache } : {}),
    ...(deps.rateLimiter ? { rateLimiter: deps.rateLimiter } : {}),
    handler: (input) => executeExplainStream(input, getClient()),
  });
}

export default createExplainStreamHandler();
