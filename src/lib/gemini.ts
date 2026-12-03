/**
 * @module lib/gemini
 * Server-side Gemini client built on `@google/genai` (SPEC sections 2, 3 and 5).
 * Pins `apiVersion: 'v1beta'`, reads `GEMINI_API_KEY`, `GEMINI_MODEL`,
 * `GEMINI_FALLBACK_MODEL` and `GEMINI_EMBED_MODEL` from `process.env`, enforces
 * a 10 s timeout, retries once on 429/503, falls back once to the fallback model
 * on overload, and validates every structured response with Zod.
 */
import {
  GoogleGenAI,
  type GenerateContentResponse,
  type GroundingChunk,
  type Schema,
} from '@google/genai';
import type { z } from 'zod';
import { API } from '../config';
import { SYSTEM_INSTRUCTION } from './prompts';
import { isSafeHttpsUrl, sanitiseModelText } from './sanitise';

/** Resolved Gemini environment configuration (never exposes the raw key externally). */
export interface GeminiEnvConfig {
  readonly apiKey: string | null;
  readonly model: string;
  readonly fallbackModel: string;
  readonly embedModel: string;
  readonly aiConfigured: boolean;
}

/** One verified web source extracted from Google Search `groundingMetadata`. */
export interface GroundedSource {
  readonly title: string;
  readonly uri: string;
}

/** Result of a Google Search grounded call. */
export interface GroundedSearchResult {
  readonly text: string;
  readonly sources: readonly GroundedSource[];
}

/** Typed Gemini client interface used by all API handlers. */
export interface GeminiClient {
  readonly model: string;
  readonly embedModel: string;
  generateJson<T>(
    prompt: string,
    responseSchema: Schema,
    zodSchema: z.ZodType<T>,
    systemInstruction?: string,
  ): Promise<T>;
  generateGroundedSearch(prompt: string, systemInstruction?: string): Promise<GroundedSearchResult>;
  embedTexts(texts: readonly string[]): Promise<number[][]>;
}

/** Optional overrides for {@link createGeminiClient} (mainly for tests). */
export interface GeminiClientOptions {
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly timeoutMs?: number;
  readonly retryDelayMs?: number;
}

/** Reads Gemini settings from environment variables with spec defaults. */
export function getGeminiConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
): GeminiEnvConfig {
  const apiKey = env['GEMINI_API_KEY']?.trim() ?? '';
  const rawModel = env['GEMINI_MODEL']?.trim() ?? '';
  const rawFallback = env['GEMINI_FALLBACK_MODEL']?.trim() ?? '';
  const rawEmbed = env['GEMINI_EMBED_MODEL']?.trim() ?? '';
  const model = rawModel.length > 0 ? rawModel : API.defaultModel;
  const fallbackModel = rawFallback.length > 0 ? rawFallback : API.defaultFallbackModel;
  const embedModel = rawEmbed.length > 0 ? rawEmbed : API.defaultEmbedModel;
  return {
    apiKey: apiKey.length > 0 ? apiKey : null,
    model,
    fallbackModel,
    embedModel,
    aiConfigured: apiKey.length > 0,
  };
}

/** True when an error carries a retryable overload status (429 or 503 UNAVAILABLE). */
function isRetryableError(error: unknown): boolean {
  const retryable: readonly number[] = API.retryableStatuses;
  if (typeof error === 'object' && error !== null && 'status' in error) {
    if (typeof error.status === 'number' && retryable.includes(error.status)) return true;
  }
  return error instanceof Error && /\b(429|503|UNAVAILABLE)\b/i.test(error.message);
}

/** Waits `ms` milliseconds. */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Runs an async SDK call with an AbortController and a hard timeout race. */
async function withTimeout<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('Gemini request timed out'));
    }, timeoutMs);
  });
  try {
    return await Promise.race([operation(controller.signal), timeoutPromise]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/** Runs `operation` with timeout and at most one retry on 429/503 responses. */
async function callWithRetry<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
  retryDelayMs: number,
): Promise<T> {
  try {
    return await withTimeout(operation, timeoutMs);
  } catch (error: unknown) {
    if (!isRetryableError(error)) throw error;
    if (retryDelayMs > 0) await delay(retryDelayMs);
    return withTimeout(operation, timeoutMs);
  }
}

/** Extracts deduplicated, verified HTTPS web sources from `groundingMetadata`. */
export function extractGroundingSources(
  response: Pick<GenerateContentResponse, 'candidates'>,
): GroundedSource[] {
  const chunks: readonly GroundingChunk[] =
    response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const seen = new Set<string>();
  const sources: GroundedSource[] = [];
  for (const chunk of chunks) {
    const uri = chunk.web?.uri?.trim();
    if (!uri || !isSafeHttpsUrl(uri) || seen.has(uri)) continue;
    seen.add(uri);
    const hostname = new URL(uri).hostname;
    const rawTitle = chunk.web?.title?.trim() ?? '';
    const cleanTitle = sanitiseModelText(rawTitle, API.maxLabelChars);
    sources.push({ title: cleanTitle.length > 0 ? cleanTitle : hostname, uri });
  }
  return sources;
}

/** Computes cosine similarity in [-1, 1] between two numeric embedding vectors. */
export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    dot += x * y;
    normA += x * x;
    normB += y * y;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return Math.min(1, Math.max(-1, dot / denom));
}

/** Maps cosine similarity from [-1, 1] into [0, 1] for rule+embedding blending. */
export function normaliseCosine(similarity: number): number {
  return Math.min(1, Math.max(0, (similarity + 1) / 2));
}

interface SdkCallContext {
  readonly ai: GoogleGenAI;
  readonly model: string;
  readonly fallbackModel: string;
  readonly embedModel: string;
  readonly timeoutMs: number;
  readonly retryDelayMs: number;
}

/** Runs a generate call with single retry, then falls back once to `fallbackModel` on 429/503. */
async function callGenerateWithFallback<T>(
  ctx: SdkCallContext,
  makeCall: (model: string, abortSignal: AbortSignal) => Promise<T>,
): Promise<T> {
  try {
    return await callWithRetry(
      (signal) => makeCall(ctx.model, signal),
      ctx.timeoutMs,
      ctx.retryDelayMs,
    );
  } catch (error: unknown) {
    if (!isRetryableError(error) || ctx.fallbackModel === ctx.model) throw error;
    return withTimeout((signal) => makeCall(ctx.fallbackModel, signal), ctx.timeoutMs);
  }
}

/** Runs a schema-constrained JSON generation call and validates the output with Zod. */
async function runJsonCall<T>(
  ctx: SdkCallContext,
  prompt: string,
  responseSchema: Schema,
  zodSchema: z.ZodType<T>,
  systemInstruction: string,
): Promise<T> {
  const response = await callGenerateWithFallback(ctx, (model, abortSignal) =>
    ctx.ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema,
        temperature: API.temperature,
        abortSignal,
      },
    }),
  );
  const rawText = response.text?.trim();
  if (!rawText) throw new Error('Empty Gemini JSON response');
  const parsed: unknown = JSON.parse(rawText);
  return zodSchema.parse(parsed);
}

/** Runs a Google Search grounded call and extracts text plus verified HTTPS sources. */
async function runGroundedCall(
  ctx: SdkCallContext,
  prompt: string,
  systemInstruction: string,
): Promise<GroundedSearchResult> {
  const response = await callGenerateWithFallback(ctx, (model, abortSignal) =>
    ctx.ai.models.generateContent({
      model,
      contents: prompt,
      config: { systemInstruction, tools: [{ googleSearch: {} }], abortSignal },
    }),
  );
  return {
    text: response.text?.trim() ?? '',
    sources: extractGroundingSources(response),
  };
}

/** Embeds a list of texts and validates that every vector is present and non-empty. */
async function runEmbedCall(ctx: SdkCallContext, texts: readonly string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const response = await callWithRetry(
    (abortSignal) =>
      ctx.ai.models.embedContent({
        model: ctx.embedModel,
        contents: [...texts],
        config: { abortSignal },
      }),
    ctx.timeoutMs,
    ctx.retryDelayMs,
  );
  const vectors = response.embeddings?.map((item) => item.values ?? []) ?? [];
  if (vectors.length !== texts.length || vectors.some((v) => v.length === 0)) {
    throw new Error('Incomplete Gemini embedding response');
  }
  return vectors;
}

/** Creates a typed Gemini client pinned to `v1beta`, or returns `null` when key is unset. */
export function createGeminiClient(options: GeminiClientOptions = {}): GeminiClient | null {
  const config = getGeminiConfig(options.env);
  if (config.apiKey === null) return null;
  const ctx: SdkCallContext = {
    ai: new GoogleGenAI({ apiKey: config.apiKey, apiVersion: API.geminiApiVersion }),
    model: config.model,
    fallbackModel: config.fallbackModel,
    embedModel: config.embedModel,
    timeoutMs: options.timeoutMs ?? API.geminiTimeoutMs,
    retryDelayMs: options.retryDelayMs ?? API.retryDelayMs,
  };
  return {
    model: config.model,
    embedModel: config.embedModel,
    generateJson: (prompt, responseSchema, zodSchema, systemInstruction = SYSTEM_INSTRUCTION) =>
      runJsonCall(ctx, prompt, responseSchema, zodSchema, systemInstruction),
    generateGroundedSearch: (prompt, systemInstruction = SYSTEM_INSTRUCTION) =>
      runGroundedCall(ctx, prompt, systemInstruction),
    embedTexts: (texts) => runEmbedCall(ctx, texts),
  };
}
