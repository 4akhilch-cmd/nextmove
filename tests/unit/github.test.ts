import { describe, expect, it } from 'vitest';
import {
  GITHUB_FAILURE_MESSAGES,
  buildEvidenceProfile,
  classifyGitHubFailure,
  daysSince,
  githubReposUrl,
  githubUserUrl,
  isValidGitHubUsername,
  minDays,
  parseGitHubResponses,
  recencyWeight,
  summariseLanguages,
  summariseTopics,
  toRepoEvidence,
  type GitHubRepo,
  type GitHubUser,
} from '../../src/core/github';
import { DEMO_STUDENT } from '../../src/data';

const NOW = new Date('2026-11-28T10:00:00Z');

const sampleUser: GitHubUser = {
  login: 'octocat',
  name: 'The Octocat',
  html_url: 'https://github.com/octocat',
  public_repos: 2,
};

const makeRepo = (overrides: Partial<GitHubRepo> = {}): GitHubRepo => ({
  name: 'demo-repo',
  fork: false,
  language: 'Python',
  topics: ['Flask', 'API'],
  stargazers_count: 2,
  pushed_at: '2026-11-28T10:00:00Z',
  html_url: 'https://github.com/octocat/demo-repo',
  ...overrides,
});

describe('core/github helpers and validation', () => {
  it('validates GitHub usernames and builds API URLs safely', () => {
    expect(isValidGitHubUsername('riya-codes-demo')).toBe(true);
    expect(isValidGitHubUsername('a')).toBe(true);
    expect(isValidGitHubUsername('-bad')).toBe(false);
    expect(isValidGitHubUsername('bad-')).toBe(false);
    expect(isValidGitHubUsername('two--hyphens')).toBe(false);
    expect(isValidGitHubUsername('has space')).toBe(false);
    expect(isValidGitHubUsername('a'.repeat(40))).toBe(false);

    expect(githubUserUrl('octocat')).toBe('https://api.github.com/users/octocat');
    expect(githubReposUrl('octocat')).toBe(
      'https://api.github.com/users/octocat/repos?per_page=100&sort=pushed',
    );
    expect(() => githubUserUrl('../evil')).toThrow(RangeError);
    expect(() => githubReposUrl('')).toThrow(RangeError);
  });

  it('classifies HTTP and network failures with helpful messages', () => {
    expect(classifyGitHubFailure(null)).toBe('network');
    expect(classifyGitHubFailure(404)).toBe('not-found');
    expect(classifyGitHubFailure(403)).toBe('rate-limited');
    expect(classifyGitHubFailure(429)).toBe('rate-limited');
    expect(classifyGitHubFailure(500)).toBe('network');
    for (const msg of Object.values(GITHUB_FAILURE_MESSAGES)) {
      expect(msg.toLowerCase()).toContain('without github');
    }
  });

  it('parses untrusted GitHub JSON responses and rejects malformed payloads', () => {
    const valid = parseGitHubResponses(
      {
        ...sampleUser,
        avatar_url: 'https://avatars.githubusercontent.com/u/1',
        extra_ignored: true,
      },
      [{ ...makeRepo(), description: 'ok', extra_ignored: 123 }],
    );
    expect(valid.ok).toBe(true);

    const noTopics = parseGitHubResponses(sampleUser, [{ ...makeRepo(), topics: undefined }]);
    expect(noTopics.ok).toBe(true);

    expect(parseGitHubResponses(null, [])).toEqual({ ok: false, failure: 'invalid-response' });
    expect(parseGitHubResponses({ login: '-invalid' }, [])).toEqual({
      ok: false,
      failure: 'invalid-response',
    });
    expect(parseGitHubResponses({ ...sampleUser, name: 123 }, [])).toEqual({
      ok: false,
      failure: 'invalid-response',
    });
    expect(parseGitHubResponses({ ...sampleUser, html_url: 'not-a-url' }, [])).toEqual({
      ok: false,
      failure: 'invalid-response',
    });
    expect(parseGitHubResponses({ ...sampleUser, avatar_url: 'http://bad' }, [])).toEqual({
      ok: false,
      failure: 'invalid-response',
    });
    expect(parseGitHubResponses(sampleUser, 'not-an-array')).toEqual({
      ok: false,
      failure: 'invalid-response',
    });
    expect(parseGitHubResponses(sampleUser, [null])).toEqual({
      ok: false,
      failure: 'invalid-response',
    });
    expect(parseGitHubResponses(sampleUser, [{ ...makeRepo(), name: '' }])).toEqual({
      ok: false,
      failure: 'invalid-response',
    });
    expect(parseGitHubResponses(sampleUser, [{ ...makeRepo(), language: 42 }])).toEqual({
      ok: false,
      failure: 'invalid-response',
    });
    expect(parseGitHubResponses(sampleUser, [{ ...makeRepo(), pushed_at: 'not-a-date' }])).toEqual({
      ok: false,
      failure: 'invalid-response',
    });
    expect(parseGitHubResponses(sampleUser, [{ ...makeRepo(), topics: [123] }])).toEqual({
      ok: false,
      failure: 'invalid-response',
    });
    expect(parseGitHubResponses(sampleUser, [{ ...makeRepo(), description: 99 }])).toEqual({
      ok: false,
      failure: 'invalid-response',
    });
    expect(
      parseGitHubResponses(sampleUser, [{ ...makeRepo(), html_url: 'http://insecure.example' }]),
    ).toEqual({ ok: false, failure: 'invalid-response' });
  });

  it('computes daysSince, recencyWeight and minDays edge cases', () => {
    expect(daysSince('2026-11-16T10:00:00Z', NOW)).toBe(12);
    expect(daysSince('2026-12-10T10:00:00Z', NOW)).toBe(0);

    expect(recencyWeight(null)).toBe(0);
    expect(recencyWeight(0)).toBe(1);
    expect(recencyWeight(-5)).toBe(1);
    expect(recencyWeight(180)).toBeCloseTo(0.5, 6);
    expect(recencyWeight(360)).toBeCloseTo(0.25, 6);

    expect(minDays([null, null])).toBeNull();
    expect(minDays([12, null, 3])).toBe(3);
  });
});

describe('buildEvidenceProfile', () => {
  it('excludes forks, counts READMEs and stars on originals, and sorts languages/topics', () => {
    const profile = buildEvidenceProfile({
      user: DEMO_STUDENT.github.user,
      repos: DEMO_STUDENT.github.repos,
      readmeRepos: DEMO_STUDENT.github.readmeRepos,
      now: new Date(DEMO_STUDENT.github.capturedAt),
    });

    expect(profile.username).toBe('riya-codes-demo');
    expect(profile.repoCount).toBe(7);
    expect(profile.originalRepoCount).toBe(6);
    // public-apis is a fork so its README does not count
    expect(profile.readmeCount).toBe(4);
    expect(profile.totalStars).toBe(6);
    expect(profile.daysSinceLastPush).toBe(3);
    expect(profile.repos[0]!.name).toBe('dsa-practice');
    expect(profile.languages[0]!.language).toBe('Python');
    expect(profile.languages[0]!.repoCount).toBe(3);
    expect(profile.topics.some((t) => t.topic === 'rest-api' && t.count === 1)).toBe(true);
  });

  it('handles empty repos, null pushed_at, null languages, and duplicate topics', () => {
    const empty = buildEvidenceProfile({
      user: sampleUser,
      repos: [],
      readmeRepos: [],
      now: NOW,
    });
    expect(empty.originalRepoCount).toBe(0);
    expect(empty.lastPush).toBeNull();
    expect(empty.daysSinceLastPush).toBeNull();
    expect(empty.languages).toEqual([]);
    expect(empty.topics).toEqual([]);

    const unpushed = toRepoEvidence(
      makeRepo({ name: 'alpha', language: null, pushed_at: null, topics: ['API', 'api'] }),
      new Set(['alpha']),
      NOW,
    );
    expect(unpushed.daysSincePush).toBeNull();
    expect(unpushed.recencyWeight).toBe(0);
    expect(unpushed.hasReadme).toBe(true);

    const pushed = toRepoEvidence(
      makeRepo({ name: 'beta', language: 'Go', topics: ['api', 'cli'] }),
      new Set(),
      NOW,
    );
    expect(summariseLanguages([unpushed, pushed])).toEqual([
      { language: 'Go', repoCount: 1, score: 1, daysSincePush: 0 },
    ]);
    expect(summariseTopics([unpushed, pushed])).toEqual([
      { topic: 'api', count: 2 },
      { topic: 'cli', count: 1 },
    ]);

    const tieProfile = buildEvidenceProfile({
      user: sampleUser,
      repos: [
        makeRepo({ name: 'unpushed', pushed_at: null, language: 'Rust' }),
        makeRepo({ name: 'old', pushed_at: '2026-01-01T00:00:00Z', language: 'Go' }),
        makeRepo({ name: 'newer', pushed_at: '2026-11-20T00:00:00Z', language: 'Go' }),
      ],
      readmeRepos: [],
      now: NOW,
    });
    expect(tieProfile.repos.map((r) => r.name)).toEqual(['newer', 'old', 'unpushed']);
    expect(tieProfile.lastPush).toBe('2026-11-20T00:00:00Z');
  });

  it('breaks language and topic ties alphabetically', () => {
    const a = toRepoEvidence(
      makeRepo({ name: 'a', language: 'Go', topics: ['z-tag'] }),
      new Set(),
      NOW,
    );
    const b = toRepoEvidence(
      makeRepo({ name: 'b', language: 'C++', topics: ['a-tag'] }),
      new Set(),
      NOW,
    );
    expect(summariseLanguages([a, b]).map((l) => l.language)).toEqual(['C++', 'Go']);
    expect(summariseTopics([a, b]).map((t) => t.topic)).toEqual(['a-tag', 'z-tag']);
  });
});
