/**
 * @module api/profile
 * POST `/api/profile` — generates three evidence-grounded profile copy items:
 * GitHub bio (<=160 chars), LinkedIn headline (<=220 chars) and About
 * paragraph (<=600 chars), with a deterministic fallback built solely from the
 * provided evidence summary.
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
import { buildProfilePrompt } from '../src/lib/prompts';
import type { SlidingWindowRateLimiter } from '../src/lib/ratelimit';
import { sanitiseModelText, sanitiseStudentText } from '../src/lib/sanitise';
import {
  PROFILE_GEMINI_SCHEMA,
  ProfileModelResponseSchema,
  ProfileRequestSchema,
  type ProfileRequest,
} from '../src/lib/schemas';

/** Response payload for `/api/profile`. */
export interface ProfileResponse extends SourcedResponse {
  readonly githubBio: string;
  readonly linkedinHeadline: string;
  readonly about: string;
}

/** Injectable dependencies for testing `/api/profile`. */
export interface ProfileHandlerDeps {
  readonly getClient?: () => GeminiClient | null;
  readonly cache?: TtlLruCache<ProfileResponse>;
  readonly rateLimiter?: SlidingWindowRateLimiter;
}

/** Builds the deterministic About paragraph from verified student evidence. */
function buildFallbackAbout(
  role: Role,
  req: ProfileRequest,
  langs: string,
  strong: string,
  project: string,
): string {
  const name = req.name ? sanitiseStudentText(req.name, 60) : '';
  const intro = name
    ? `I am ${name}, a Year ${String(req.year)} engineering student preparing for ${role.title} roles.`
    : `I am a Year ${String(req.year)} engineering student preparing for ${role.title} roles.`;
  const reposLine =
    req.evidenceSummary.originalRepos > 0
      ? `I have published ${String(req.evidenceSummary.originalRepos)} original public repositories on GitHub${langs ? ` using ${langs}` : ''}.`
      : langs
        ? `I have been practising with ${langs}.`
        : '';
  const parts = [
    intro,
    reposLine,
    strong ? `My strongest areas so far include ${strong}.` : '',
    project ? `Right now I am building ${project} to close my top skill gaps.` : '',
  ];
  return sanitiseModelText(parts.filter(Boolean).join(' '), API.maxAboutChars);
}

/** Deterministic fallback built strictly from verified evidence fields. */
function buildFallback(role: Role, req: ProfileRequest): ProfileResponse {
  const ev = req.evidenceSummary;
  const langs = ev.topLanguages
    .slice(0, 3)
    .map((l) => sanitiseStudentText(l, 40))
    .join(', ');
  const strong = ev.strongSkills
    .slice(0, 3)
    .map((s) => sanitiseStudentText(s, 80))
    .join(', ');
  const project = ev.selectedProjectTitle
    ? sanitiseStudentText(ev.selectedProjectTitle, API.maxTaskTitleChars)
    : '';
  const bioParts = [
    `Year ${String(req.year)} engineering student aiming for ${role.title}.`,
    langs ? `Building with ${langs}.` : '',
    project ? `Currently working on ${project}.` : '',
  ];
  const headlineParts = [
    `Year ${String(req.year)} B.Tech Student`,
    `Aspiring ${role.title}`,
    langs || strong || 'Software Engineering',
  ];
  return {
    source: 'fallback',
    githubBio: sanitiseModelText(bioParts.filter(Boolean).join(' '), API.maxGitHubBioChars),
    linkedinHeadline: sanitiseModelText(headlineParts.join(' | '), API.maxLinkedInHeadlineChars),
    about: buildFallbackAbout(role, req, langs, strong, project),
  };
}

/** Creates the `/api/profile` HTTP handler. */
export function createProfileHandler(deps: ProfileHandlerDeps = {}): ApiHandler {
  const getClient = deps.getClient ?? (() => createGeminiClient());
  return createPostHandler<ProfileRequest, ProfileResponse>({
    namespace: 'profile',
    schema: ProfileRequestSchema,
    ...(deps.cache ? { cache: deps.cache } : {}),
    ...(deps.rateLimiter ? { rateLimiter: deps.rateLimiter } : {}),
    handler: async (input) => {
      const role = getRole(ROLES, input.roleId);
      const client = getClient();
      if (!client) {
        logAiFallback('profile', 'no_key');
        return buildFallback(role, input);
      }
      try {
        const modelOut = await client.generateJson(
          buildProfilePrompt(role.title, input),
          PROFILE_GEMINI_SCHEMA,
          ProfileModelResponseSchema,
        );
        const githubBio = sanitiseModelText(modelOut.githubBio, API.maxGitHubBioChars);
        const linkedinHeadline = sanitiseModelText(
          modelOut.linkedinHeadline,
          API.maxLinkedInHeadlineChars,
        );
        const about = sanitiseModelText(modelOut.about, API.maxAboutChars);
        if (!githubBio || !linkedinHeadline || !about) {
          logAiFallback('profile', 'schema');
          return buildFallback(role, input);
        }
        return { source: 'ai', githubBio, linkedinHeadline, about };
      } catch (error: unknown) {
        logAiFallback('profile', classifyFallbackReason(error));
        return buildFallback(role, input);
      }
    },
  });
}

export default createProfileHandler();
