/**
 * @module app/api-client
 * Browser-side clients for NextMove's `/api/*` endpoints (with `sessionStorage`
 * caching per input hash) and direct GitHub public REST API lookups.
 */
import type { ExplainResponse } from '../../api/explain';
import type { ExplainStreamResponse } from '../../api/explain-stream';
import type { HealthResponse } from '../../api/health';
import type { LiveResponse } from '../../api/live';
import type { MatchResponse } from '../../api/match';
import type { ProfileResponse } from '../../api/profile';
import type { ProjectsResponse } from '../../api/projects';
import type { WeekResponse } from '../../api/week';
import {
  buildEvidenceProfile,
  classifyGitHubFailure,
  GITHUB_FAILURE_MESSAGES,
  githubReposUrl,
  githubUserUrl,
  isValidGitHubUsername,
  parseGitHubResponses,
  type EvidenceProfile,
} from '../core/github';
import type {
  ExplainRequest,
  ExplainStreamRequest,
  LiveRequest,
  MatchRequest,
  ProfileRequest,
  ProjectsRequest,
  WeekRequest,
} from '../lib/schemas';
import type { AiMode } from '../ui/types';

const SESSION_PREFIX = 'nextmove.api.v1:';
const FNV_OFFSET = 2166136261;
const FNV_PRIME = 16777619;

/** Computes a fast deterministic hex hash for `sessionStorage` cache keys. */
export function hashInput(value: unknown): string {
  const str = JSON.stringify(value);
  let hash = FNV_OFFSET;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** Reads a cached JSON response from `sessionStorage` if available. */
function readSessionCache(key: string): unknown {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

/** Writes a JSON response to `sessionStorage`, ignoring storage failures. */
function writeSessionCache(key: string, value: unknown): void {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or privacy-mode storage errors.
  }
}

/** Checks `/api/health` to determine initial AI status pill state. */
export async function checkAiHealth(): Promise<AiMode> {
  try {
    const res = await fetch('/api/health', { headers: { Accept: 'application/json' } });
    if (!res.ok) return 'fallback';
    const data = (await res.json()) as Partial<HealthResponse>;
    return data.aiConfigured === true ? 'live' : 'fallback';
  } catch {
    return 'fallback';
  }
}

/** Calls a POST `/api/<endpoint>` with per-input `sessionStorage` caching. */
async function postApi<T extends { readonly source: 'ai' | 'fallback' }>(
  endpoint: string,
  payload: unknown,
  bypassCache = false,
): Promise<T> {
  const key = `${SESSION_PREFIX}${endpoint}:${hashInput(payload)}`;
  if (!bypassCache) {
    const cached = readSessionCache(key) as T | null;
    if (cached !== null) return cached;
  }
  const res = await fetch(`/api/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Request failed (${String(res.status)}).`);
  }
  const data = (await res.json()) as T;
  if (data.source === 'ai') writeSessionCache(key, data);
  return data;
}

/** Requests gap explanations from `/api/explain`. */
export function fetchGapExplanations(
  payload: ExplainRequest,
  bypassCache = false,
): Promise<ExplainResponse> {
  return postApi<ExplainResponse>('explain', payload, bypassCache);
}

/** Requests post-Class-10 stream fit explanations from `/api/explain-stream`. */
export function fetchStreamExplanations(
  payload: ExplainStreamRequest,
  bypassCache = false,
): Promise<ExplainStreamResponse> {
  return postApi<ExplainStreamResponse>('explain-stream', payload, bypassCache);
}

/** Requests 3 tailored portfolio projects from `/api/projects`. */
export function fetchProjectIdeas(
  payload: ProjectsRequest,
  bypassCache = false,
): Promise<ProjectsResponse> {
  return postApi<ProjectsResponse>('projects', payload, bypassCache);
}

/** Requests grounded live opportunity search results from `/api/live`. */
export function fetchLiveOpportunities(
  payload: LiveRequest,
  bypassCache = false,
): Promise<LiveResponse> {
  return postApi<LiveResponse>('live', payload, bypassCache);
}

/** Requests evidence-grounded profile copy from `/api/profile`. */
export function fetchProfilePolish(
  payload: ProfileRequest,
  bypassCache = false,
): Promise<ProfileResponse> {
  return postApi<ProfileResponse>('profile', payload, bypassCache);
}

/** Requests polished weekly task wording from `/api/week`. */
export function fetchPolishedWeek(
  payload: WeekRequest,
  bypassCache = false,
): Promise<WeekResponse> {
  return postApi<WeekResponse>('week', payload, bypassCache);
}

/** Requests blended rule+embedding rankings from `/api/match`. */
export function fetchBlendedMatch(
  payload: MatchRequest,
  bypassCache = false,
): Promise<MatchResponse> {
  return postApi<MatchResponse>('match', payload, bypassCache);
}

/** Result of a live browser GitHub API lookup. */
export type GitHubLookupResult =
  | { readonly ok: true; readonly evidence: EvidenceProfile }
  | {
      readonly ok: false;
      readonly kind: 'not-found' | 'rate-limited' | 'network';
      readonly message: string;
    };

/** Maps a `GitHubFailure` to the UI panel's 3 error categories. */
function toPanelKind(
  failure: ReturnType<typeof classifyGitHubFailure>,
): 'not-found' | 'rate-limited' | 'network' {
  if (failure === 'not-found' || failure === 'rate-limited') return failure;
  return 'network';
}

/** Maps a failed HTTP status to a GitHub lookup error object. */
function failureResult(status: number | null): Extract<GitHubLookupResult, { ok: false }> {
  const failure = classifyGitHubFailure(status);
  return { ok: false, kind: toPanelKind(failure), message: GITHUB_FAILURE_MESSAGES[failure] };
}

/** Fetches a student's public GitHub profile and repos directly in the browser. */
export async function lookupGitHubProfile(
  username: string,
  now: Date = new Date(),
): Promise<GitHubLookupResult> {
  const trimmed = username.trim();
  if (!isValidGitHubUsername(trimmed)) {
    return { ok: false, kind: 'not-found', message: GITHUB_FAILURE_MESSAGES['invalid-username'] };
  }
  try {
    const headers = { Accept: 'application/vnd.github+json' };
    const [userRes, reposRes] = await Promise.all([
      fetch(githubUserUrl(trimmed), { headers }),
      fetch(githubReposUrl(trimmed), { headers }),
    ]);
    if (!userRes.ok) return failureResult(userRes.status);
    if (!reposRes.ok) return failureResult(reposRes.status);
    const parsed = parseGitHubResponses(await userRes.json(), await reposRes.json());
    if (!parsed.ok) {
      return { ok: false, kind: 'network', message: GITHUB_FAILURE_MESSAGES['invalid-response'] };
    }
    const readmeRepos = parsed.repos
      .filter((r) => !r.fork && Boolean(r.description?.trim()))
      .map((r) => r.name);
    return {
      ok: true,
      evidence: buildEvidenceProfile({ user: parsed.user, repos: parsed.repos, readmeRepos, now }),
    };
  } catch {
    return failureResult(null);
  }
}
