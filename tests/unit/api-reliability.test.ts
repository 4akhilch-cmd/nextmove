import type * as GenAIModule from '@google/genai';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGenerateContent = vi.fn();

vi.mock('@google/genai', async (importOriginal) => {
  const actual = await importOriginal<typeof GenAIModule>();
  class MockGoogleGenAI {
    readonly models = {
      generateContent: mockGenerateContent,
      embedContent: vi.fn(),
    };
  }
  return { ...actual, GoogleGenAI: MockGoogleGenAI };
});

import { createExplainHandler, type ExplainResponse } from '../../api/explain';
import { TtlLruCache } from '../../src/lib/cache';
import { createGeminiClient } from '../../src/lib/gemini';
import type { ApiHandler, ApiResponse } from '../../src/lib/http';
import { SlidingWindowRateLimiter } from '../../src/lib/ratelimit';

async function invoke(
  handler: ApiHandler,
  body: unknown,
): Promise<{ status: number; body: ExplainResponse }> {
  let raw = '';
  const res: ApiResponse = {
    statusCode: 200,
    setHeader: () => undefined,
    end(chunk) {
      raw = chunk ?? '';
    },
  };
  await handler({ method: 'POST', headers: {}, body }, res);
  return { status: res.statusCode, body: JSON.parse(raw) as ExplainResponse };
}

describe('API reliability: single parse/schema retry and safe structured fallback logs', () => {
  const secretKey = 'AIzaSy-SUPER-SECRET-KEY-DO-NOT-LOG';
  const studentEvidence = 'SECRET_STUDENT_EVIDENCE_PAYLOAD';
  const validRequest = {
    roleId: 'backend',
    gaps: [
      {
        skillId: 'testing',
        skillName: 'Automated testing',
        status: 'missing',
        evidence: studentEvidence,
      },
    ],
  };

  beforeEach(() => {
    mockGenerateContent.mockReset();
  });

  it('retries once on invalid JSON and returns source "ai" when second attempt succeeds', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      mockGenerateContent
        .mockResolvedValueOnce({ text: '{truncated json SECRET_RAW_MODEL_OUTPUT' })
        .mockResolvedValueOnce({
          text: JSON.stringify({
            explanations: [{ skillId: 'testing', why: 'Tests catch regressions early.' }],
          }),
        });

      const handler = createExplainHandler({
        getClient: () =>
          createGeminiClient({
            env: { GEMINI_API_KEY: secretKey },
            timeoutMs: 500,
            retryDelayMs: 0,
          }),
        cache: new TtlLruCache(),
        rateLimiter: new SlidingWindowRateLimiter(),
      });

      const res = await invoke(handler, validRequest);
      expect(res.status).toBe(200);
      expect(res.body.source).toBe('ai');
      expect(res.body.explanations[0]?.why).toBe('Tests catch regressions early.');
      expect(mockGenerateContent).toHaveBeenCalledTimes(2);
      expect(warnSpy).not.toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('falls back after two invalid JSON responses and logs only safe structured metadata', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      mockGenerateContent
        .mockResolvedValueOnce({ text: '{bad-1 SECRET_RAW_MODEL_OUTPUT' })
        .mockResolvedValueOnce({ text: '{bad-2 SECRET_RAW_MODEL_OUTPUT' });

      const handler = createExplainHandler({
        getClient: () =>
          createGeminiClient({
            env: { GEMINI_API_KEY: secretKey },
            timeoutMs: 500,
            retryDelayMs: 0,
          }),
        cache: new TtlLruCache(),
        rateLimiter: new SlidingWindowRateLimiter(),
      });

      const res = await invoke(handler, validRequest);
      expect(res.status).toBe(200);
      expect(res.body.source).toBe('fallback');
      expect(mockGenerateContent).toHaveBeenCalledTimes(2);
      expect(warnSpy).toHaveBeenCalledTimes(1);

      const logged = String(warnSpy.mock.calls[0]?.[0] ?? '');
      expect(JSON.parse(logged)).toEqual({
        event: 'ai_fallback',
        endpoint: 'explain',
        reason: 'parse',
      });
      expect(logged).not.toContain(secretKey);
      expect(logged).not.toContain(studentEvidence);
      expect(logged).not.toContain('SECRET_RAW_MODEL_OUTPUT');
      expect(logged).not.toContain('Automated testing');
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('logs accurate safe reasons for no_key, schema, http_503, timeout, and unknown', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const makeHandler = (getClient: () => ReturnType<typeof createGeminiClient>) =>
        createExplainHandler({
          getClient,
          cache: new TtlLruCache(),
          rateLimiter: new SlidingWindowRateLimiter(),
        });

      // 1. no_key
      expect(
        (
          await invoke(
            makeHandler(() => null),
            validRequest,
          )
        ).body.source,
      ).toBe('fallback');

      // 2. schema (Zod failure twice)
      mockGenerateContent
        .mockResolvedValueOnce({ text: JSON.stringify({ wrong: 'SECRET_MODEL_OUT' }) })
        .mockResolvedValueOnce({ text: JSON.stringify({ wrong: 'SECRET_MODEL_OUT' }) });
      const schemaHandler = makeHandler(() =>
        createGeminiClient({ env: { GEMINI_API_KEY: secretKey }, timeoutMs: 500, retryDelayMs: 0 }),
      );
      expect((await invoke(schemaHandler, validRequest)).body.source).toBe('fallback');

      // 3. http_503
      mockGenerateContent
        .mockRejectedValueOnce({ status: 503, message: `failed with ${secretKey}` })
        .mockRejectedValueOnce({ status: 503, message: `failed with ${secretKey}` });
      const httpHandler = makeHandler(() =>
        createGeminiClient({ env: { GEMINI_API_KEY: secretKey }, timeoutMs: 500, retryDelayMs: 0 }),
      );
      expect((await invoke(httpHandler, validRequest)).body.source).toBe('fallback');

      // 4. timeout
      mockGenerateContent.mockImplementationOnce(() => new Promise(() => undefined));
      const timeoutHandler = makeHandler(() =>
        createGeminiClient({ env: { GEMINI_API_KEY: secretKey }, timeoutMs: 20, retryDelayMs: 0 }),
      );
      expect((await invoke(timeoutHandler, validRequest)).body.source).toBe('fallback');

      // 5. unknown
      mockGenerateContent.mockRejectedValueOnce(new Error(`boom ${studentEvidence}`));
      const unknownHandler = makeHandler(() =>
        createGeminiClient({ env: { GEMINI_API_KEY: secretKey }, timeoutMs: 500, retryDelayMs: 0 }),
      );
      expect((await invoke(unknownHandler, validRequest)).body.source).toBe('fallback');

      const entries = warnSpy.mock.calls.map(
        (call) =>
          JSON.parse(String(call[0])) as { event: string; endpoint: string; reason: string },
      );
      expect(entries).toEqual([
        { event: 'ai_fallback', endpoint: 'explain', reason: 'no_key' },
        { event: 'ai_fallback', endpoint: 'explain', reason: 'schema' },
        { event: 'ai_fallback', endpoint: 'explain', reason: 'http_503' },
        { event: 'ai_fallback', endpoint: 'explain', reason: 'timeout' },
        { event: 'ai_fallback', endpoint: 'explain', reason: 'unknown' },
      ]);

      const allLogged = warnSpy.mock.calls.map((c) => String(c[0])).join('\n');
      expect(allLogged).not.toContain(secretKey);
      expect(allLogged).not.toContain(studentEvidence);
      expect(allLogged).not.toContain('SECRET_MODEL_OUT');
    } finally {
      warnSpy.mockRestore();
    }
  });
});
