/**
 * @module core/github
 * Turns GitHub public REST API responses into an evidence profile: what the
 * student has actually built, weighted by recency. Pure: the caller fetches
 * and passes `now`, so results are deterministic and testable.
 */
import { GITHUB, HTTP_STATUS, MS_PER_DAY } from '../config';

/** Validated GitHub repository subset used by NextMove. */
export interface GitHubRepo {
  readonly name: string;
  readonly fork: boolean;
  readonly language: string | null;
  readonly topics: readonly string[];
  readonly stargazers_count: number;
  readonly pushed_at: string | null;
  readonly html_url: string;
  readonly description?: string | null;
}

/** Validated GitHub user subset used by NextMove. */
export interface GitHubUser {
  readonly login: string;
  readonly name: string | null;
  readonly html_url: string;
  readonly public_repos: number;
  readonly avatar_url?: string;
}

/** Why a GitHub lookup failed, mapped to a user-facing message. */
export type GitHubFailure =
  'invalid-username' | 'not-found' | 'rate-limited' | 'network' | 'invalid-response';

/** Plain-language messages for each failure; every one offers a way forward. */
export const GITHUB_FAILURE_MESSAGES: Readonly<Record<GitHubFailure, string>> = {
  'invalid-username':
    'That does not look like a GitHub username. Check the spelling or continue without GitHub.',
  'not-found': 'We could not find that GitHub user. Check the spelling or continue without GitHub.',
  'rate-limited':
    'GitHub is limiting requests right now. Try again in a few minutes or continue without GitHub.',
  network: 'We could not reach GitHub. Check your connection or continue without GitHub.',
  'invalid-response':
    'GitHub sent data we could not read. Continue without GitHub and try again later.',
};

/** One original repo as evidence, with its recency weight. */
export interface RepoEvidence {
  readonly name: string;
  readonly language: string | null;
  readonly topics: readonly string[];
  readonly stars: number;
  readonly hasReadme: boolean;
  readonly pushedAt: string | null;
  readonly daysSincePush: number | null;
  readonly recencyWeight: number;
}

/** A language aggregated over original repos. */
export interface LanguageEvidence {
  readonly language: string;
  readonly repoCount: number;
  readonly score: number;
  readonly daysSincePush: number | null;
}

/** A repo topic and how many original repos use it. */
export interface TopicEvidence {
  readonly topic: string;
  readonly count: number;
}

/** Everything the rules engine knows about a student's public work. */
export interface EvidenceProfile {
  readonly username: string;
  readonly profileUrl: string;
  readonly repoCount: number;
  readonly originalRepoCount: number;
  readonly readmeCount: number;
  readonly totalStars: number;
  readonly lastPush: string | null;
  readonly daysSinceLastPush: number | null;
  readonly languages: readonly LanguageEvidence[];
  readonly topics: readonly TopicEvidence[];
  /** Original (non-fork) repos only, most recently pushed first. */
  readonly repos: readonly RepoEvidence[];
}

/** Inputs for {@link buildEvidenceProfile}. */
export interface EvidenceInput {
  readonly user: GitHubUser;
  readonly repos: readonly GitHubRepo[];
  /** Names of repos known to have a README (fetched separately by the caller). */
  readonly readmeRepos: readonly string[];
  readonly now: Date;
}

/** True when `username` is a syntactically valid GitHub login. */
export function isValidGitHubUsername(username: string): boolean {
  return GITHUB.usernamePattern.test(username);
}

/** Throws a typed error for invalid usernames before any URL is built. */
function assertUsername(username: string): void {
  if (!isValidGitHubUsername(username)) throw new RangeError('invalid-username');
}

/** URL of the public user endpoint. */
export function githubUserUrl(username: string): string {
  assertUsername(username);
  return `${GITHUB.apiBase}/users/${encodeURIComponent(username)}`;
}

/** URL of the public repos endpoint, most recently pushed first. */
export function githubReposUrl(username: string): string {
  assertUsername(username);
  const query = new URLSearchParams({ per_page: String(GITHUB.reposPerPage), sort: 'pushed' });
  return `${githubUserUrl(username)}/repos?${query.toString()}`;
}

/** Maps an HTTP status (or `null` for a network error) to a failure kind. */
export function classifyGitHubFailure(status: number | null): GitHubFailure {
  if (status === null) return 'network';
  if (status === HTTP_STATUS.notFound) return 'not-found';
  if (status === HTTP_STATUS.forbidden || status === HTTP_STATUS.tooManyRequests) {
    return 'rate-limited';
  }
  return 'network';
}

/** Result of validating raw GitHub JSON. */
export type GitHubParseResult =
  | { readonly ok: true; readonly user: GitHubUser; readonly repos: GitHubRepo[] }
  | { readonly ok: false; readonly failure: GitHubFailure };

/** True for a well-formed `https://` URL string. */
function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

/** True for a non-negative safe integer. */
function isNonNegInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

/** Validates an untrusted GitHub user payload. */
function parseUser(raw: unknown): GitHubUser | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const obj = raw as Record<string, unknown>;
  const { login, name, html_url: htmlUrl, public_repos: publicRepos, avatar_url: avatarUrl } = obj;
  if (typeof login !== 'string' || !GITHUB.usernamePattern.test(login)) return null;
  if (name !== null && (typeof name !== 'string' || name.length > 255)) return null;
  if (!isHttpsUrl(htmlUrl) || !isNonNegInt(publicRepos)) return null;
  if (avatarUrl !== undefined && !isHttpsUrl(avatarUrl)) return null;
  return {
    login,
    name,
    html_url: htmlUrl,
    public_repos: publicRepos,
    ...(avatarUrl !== undefined ? { avatar_url: avatarUrl } : {}),
  };
}

/** Validates one untrusted GitHub repository payload. */
function parseRepo(raw: unknown): GitHubRepo | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const obj = raw as Record<string, unknown>;
  const { name, fork, language, topics, stargazers_count: stars, pushed_at: pushedAt } = obj;
  const { html_url: htmlUrl, description } = obj;
  if (typeof name !== 'string' || name.length === 0 || name.length > 100) return null;
  if (typeof fork !== 'boolean' || !isNonNegInt(stars) || !isHttpsUrl(htmlUrl)) return null;
  if (language !== null && (typeof language !== 'string' || language.length > 60)) return null;
  if (pushedAt !== null && (typeof pushedAt !== 'string' || Number.isNaN(Date.parse(pushedAt)))) {
    return null;
  }
  const rawTopics = topics ?? [];
  if (
    !Array.isArray(rawTopics) ||
    rawTopics.length > GITHUB.maxTopicsPerRepo ||
    !rawTopics.every((t) => typeof t === 'string' && t.length <= 50)
  ) {
    return null;
  }
  const validDesc =
    description === undefined ||
    description === null ||
    (typeof description === 'string' && description.length <= 400);
  if (!validDesc) return null;
  return {
    name,
    fork,
    language,
    topics: rawTopics as string[],
    stargazers_count: stars,
    pushed_at: pushedAt,
    html_url: htmlUrl,
    ...(description !== undefined ? { description } : {}),
  };
}

/** Validates untrusted user and repos JSON from the GitHub API. */
export function parseGitHubResponses(userJson: unknown, reposJson: unknown): GitHubParseResult {
  const user = parseUser(userJson);
  if (!user || !Array.isArray(reposJson) || reposJson.length > GITHUB.maxRepos) {
    return { ok: false, failure: 'invalid-response' };
  }
  const repos: GitHubRepo[] = [];
  for (const item of reposJson) {
    const repo = parseRepo(item);
    if (!repo) return { ok: false, failure: 'invalid-response' };
    repos.push(repo);
  }
  return { ok: true, user, repos };
}

/** Whole days between an ISO timestamp and `now` (never negative). */
export function daysSince(isoTimestamp: string, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - Date.parse(isoTimestamp)) / MS_PER_DAY));
}

/** Exponential recency weight in (0, 1]: halves every `recencyHalfLifeDays`. */
export function recencyWeight(days: number | null): number {
  if (days === null) return 0;
  return 0.5 ** (Math.max(0, days) / GITHUB.recencyHalfLifeDays);
}

/** Converts one validated repo into evidence. */
export function toRepoEvidence(
  repo: GitHubRepo,
  readme: ReadonlySet<string>,
  now: Date,
): RepoEvidence {
  const days = repo.pushed_at === null ? null : daysSince(repo.pushed_at, now);
  return {
    name: repo.name,
    language: repo.language,
    topics: repo.topics.map((t) => t.toLowerCase()),
    stars: repo.stargazers_count,
    hasReadme: readme.has(repo.name),
    pushedAt: repo.pushed_at,
    daysSincePush: days,
    recencyWeight: recencyWeight(days),
  };
}

/** Smallest non-null value, or null when there is none. */
export function minDays(values: readonly (number | null)[]): number | null {
  const known = values.filter((v): v is number => v !== null);
  return known.length === 0 ? null : Math.min(...known);
}

/** Aggregates languages by recency-weighted score, highest first. */
export function summariseLanguages(repos: readonly RepoEvidence[]): LanguageEvidence[] {
  const groups = new Map<string, RepoEvidence[]>();
  for (const repo of repos) {
    if (repo.language === null) continue;
    groups.set(repo.language, [...(groups.get(repo.language) ?? []), repo]);
  }
  return [...groups.entries()]
    .map(([language, list]) => ({
      language,
      repoCount: list.length,
      score: list.reduce((sum, r) => sum + r.recencyWeight, 0),
      daysSincePush: minDays(list.map((r) => r.daysSincePush)),
    }))
    .sort((a, b) => b.score - a.score || a.language.localeCompare(b.language));
}

/** Counts topics across repos, most common first, then alphabetical. */
export function summariseTopics(repos: readonly RepoEvidence[]): TopicEvidence[] {
  const counts = new Map<string, number>();
  for (const topic of repos.flatMap((r) => [...new Set(r.topics)])) {
    counts.set(topic, (counts.get(topic) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic));
}

/** Latest push timestamp among repos, or null. */
function latestPush(repos: readonly RepoEvidence[]): string | null {
  const pushes = repos.map((r) => r.pushedAt).filter((p): p is string => p !== null);
  return pushes.length === 0
    ? null
    : pushes.reduce((a, b) => (Date.parse(a) >= Date.parse(b) ? a : b));
}

/** Sort key for recency: repos never pushed sort last. */
function pushAge(repo: RepoEvidence): number {
  return repo.daysSincePush ?? Number.MAX_SAFE_INTEGER;
}

/** Builds the evidence profile from validated GitHub data (forks are excluded as evidence). */
export function buildEvidenceProfile(input: EvidenceInput): EvidenceProfile {
  const readme = new Set(input.readmeRepos);
  const originals = input.repos
    .filter((repo) => !repo.fork)
    .map((repo) => toRepoEvidence(repo, readme, input.now))
    .sort((a, b) => pushAge(a) - pushAge(b));
  const lastPush = latestPush(originals);
  return {
    username: input.user.login,
    profileUrl: input.user.html_url,
    repoCount: input.repos.length,
    originalRepoCount: originals.length,
    readmeCount: originals.filter((r) => r.hasReadme).length,
    totalStars: originals.reduce((sum, r) => sum + r.stars, 0),
    lastPush,
    daysSinceLastPush: lastPush === null ? null : daysSince(lastPush, input.now),
    languages: summariseLanguages(originals),
    topics: summariseTopics(originals),
    repos: originals,
  };
}
