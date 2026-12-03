/**
 * @module data/curated
 * Lightweight browser-facing accessor for the curated JSON files (validated by
 * Zod in `src/data/index.ts` during unit tests, CI, and API startup). Keeping
 * Zod out of the client entry keeps the browser JS bundle well under 60 KB gzip.
 */
import assessmentJson from './assessment.json';
import demoStudentJson from './demo-student.json';
import opportunitiesJson from './opportunities.json';
import rolesJson from './roles.json';
import streamsJson from './streams.json';
import type {
  AssessmentQuestion,
  DemoStudent,
  Opportunity,
  Role,
  RoleId,
  StreamOption,
} from './schemas';

/** Looks up a role by id. @throws when the id is unknown. */
export function getRole(roles: readonly Role[], id: RoleId): Role {
  const role = roles.find((r) => r.id === id);
  if (!role) throw new Error(`Unknown role "${id}"`);
  return role;
}

/** Looks up a post-Class-10 stream option by id. @throws when unknown. */
export function getStream(streams: readonly StreamOption[], id: string): StreamOption {
  const stream = streams.find((s) => s.id === id);
  if (!stream) throw new Error(`Unknown stream "${id}"`);
  return stream;
}

/** All seven roles. */
export const ROLES: readonly Role[] = rolesJson as readonly Role[];

/** Curated recurring opportunities. */
export const OPPORTUNITIES: readonly Opportunity[] = opportunitiesJson as readonly Opportunity[];

/** Riya, the demo student. */
export const DEMO_STUDENT: DemoStudent = demoStudentJson as DemoStudent;

/** Post-Class-10 stream options. */
export const STREAMS: readonly StreamOption[] = streamsJson as readonly StreamOption[];

/** 10-question interest + aptitude bank. */
export const ASSESSMENT_QUESTIONS: readonly AssessmentQuestion[] = assessmentJson;
