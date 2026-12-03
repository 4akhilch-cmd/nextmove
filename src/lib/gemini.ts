/**
 * @module lib/gemini
 * Server-side Gemini client built on `@google/genai` (SPEC sections 2, 3 and 5).
 * Pins `apiVersion: 'v1beta'`, reads `GEMINI_API_KEY`, `GEMINI_MODEL`,
 * `GEMINI_FALLBACK_MODEL` and `GEMINI_EMBED_MODEL` from `process.env`, enforces
 * a 10 s total budget, retries once on 429/503 (falling back once to the
 * fallback model on overload), retries once on invalid JSON / Zod schema output
 * within the same timeout budget, and provides safe structured fallback logging.
 */
import {
  GoogleGenAI,
  type GenerateContentResponse,
  type GroundingChunk,
  type Schema,
} from '@google/genai';
import { ZodError, type z } from 'zod';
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

/** Safe, non-sensitive fallback reason emitted in structured server logs. */
export type FallbackReason =
  'no_key' | 'timeout' | `http_${number}` | 'parse' | 'schema' | 'unknown';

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

/** Classifies an AI failure into a safe, non-sensitive fallback reason tag. */
export function classifyFallbackReason(error: unknown): FallbackReason {
  if (error instanceof ZodError) return 'schema';
  if (error instanceof SyntaxError) return 'parse';
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = error.status;
    if (typeof status === 'number' && Number.isInteger(status) && status >= 100 && status <= 599) {
      return `http_${String(status)}` as `http_${number}`;
    }
  }
  if (error instanceof Error && /timed out/i.test(error.message)) return 'timeout';
  return 'unknown';
}

/** Emits one structured JSON warning on every fallback (never logs secrets, prompts or output). */
export function logAiFallback(endpoint: string, reason: FallbackReason): void {
  console.warn(JSON.stringify({ event: 'ai_fallback', endpoint, reason }));
}

/** True when an error carries a retryable overload status (429 or 503 UNAVAILABLE). */
function isRetryableError(error: unknown): boolean {
  const retryable: readonly number[] = API.retryableStatuses;
  if (typeof error === 'object' && error !== null && 'status' in error) {
    if (typeof error.status === 'number' && retryable.includes(error.status)) return true;
  }
  return error instanceof Error && /\b(429|503|UNAVAILABLE)\b/i.test(error.message);
}

/** True when model output failed JSON parsing or Zod schema validation. */
function isInvalidOutputError(error: unknown): boolean {
  return error instanceof SyntaxError || error instanceof ZodError;
}

/** Waits `ms` milliseconds. */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Returns remaining milliseconds before `deadline`, throwing on expiry. */
function remainingBudget(deadline: number): number {
  const left = deadline - Date.now();
  if (left <= 0) throw new Error('Gemini request timed out');
  return left;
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

/** Runs `operation` within `deadline` with at most one retry on 429/503 responses. */
async function callWithRetry<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  deadline: number,
  retryDelayMs: number,
): Promise<T> {
  try {
    return await withTimeout(operation, remainingBudget(deadline));
  } catch (error: unknown) {
    if (!isRetryableError(error)) throw error;
    const waitMs = Math.min(retryDelayMs, Math.max(0, deadline - Date.now()));
    if (waitMs > 0) await delay(waitMs);
    return withTimeout(operation, remainingBudget(deadline));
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

/** Runs a generate call within `deadline`, falling back once to `fallbackModel` on 429/503. */
async function callGenerateWithFallback<T>(
  ctx: SdkCallContext,
  deadline: number,
  makeCall: (model: string, abortSignal: AbortSignal) => Promise<T>,
): Promise<T> {
  try {
    return await callWithRetry((signal) => makeCall(ctx.model, signal), deadline, ctx.retryDelayMs);
  } catch (error: unknown) {
    if (!isRetryableError(error) || ctx.fallbackModel === ctx.model) throw error;
    return withTimeout((signal) => makeCall(ctx.fallbackModel, signal), remainingBudget(deadline));
  }
}

/** Executes one JSON generation attempt, parsing and validating strictly with Zod. */
async function attemptJsonCall<T>(
  ctx: SdkCallContext,
  prompt: string,
  responseSchema: Schema,
  zodSchema: z.ZodType<T>,
  systemInstruction: string,
  deadline: number,
): Promise<T> {
  const response = await callGenerateWithFallback(ctx, deadline, (model, abortSignal) =>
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
  if (!rawText) throw new SyntaxError('Empty Gemini JSON response');
  const parsed: unknown = JSON.parse(rawText);
  return zodSchema.parse(parsed);
}

/** Runs schema-constrained JSON generation with one retry on parse/schema failure within budget. */
async function runJsonCall<T>(
  ctx: SdkCallContext,
  prompt: string,
  responseSchema: Schema,
  zodSchema: z.ZodType<T>,
  systemInstruction: string,
): Promise<T> {
  const deadline = Date.now() + ctx.timeoutMs;
  try {
    return await attemptJsonCall(
      ctx,
      prompt,
      responseSchema,
      zodSchema,
      systemInstruction,
      deadline,
    );
  } catch (error: unknown) {
    if (!isInvalidOutputError(error)) throw error;
    return attemptJsonCall(ctx, prompt, responseSchema, zodSchema, systemInstruction, deadline);
  }
}

/** Runs a Google Search grounded call and extracts text plus verified HTTPS sources. */
async function runGroundedCall(
  ctx: SdkCallContext,
  prompt: string,
  systemInstruction: string,
): Promise<GroundedSearchResult> {
  const deadline = Date.now() + ctx.timeoutMs;
  const response = await callGenerateWithFallback(ctx, deadline, (model, abortSignal) =>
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
  const deadline = Date.now() + ctx.timeoutMs;
  const response = await callWithRetry(
    (abortSignal) =>
      ctx.ai.models.embedContent({
        model: ctx.embedModel,
        contents: [...texts],
        config: { abortSignal },
      }),
    deadline,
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
