/**
 * @module data/curated
 * Lightweight browser-facing accessor for the curated JSON files (validated by
 * Zod in `src/data/index.ts` during unit tests, CI, and API startup). Keeping
 * Zod out of the client entry keeps the browser JS bundle well under 60 KB gzip.
 */
import demoStudentJson from './demo-student.json';
import opportunitiesJson from './opportunities.json';
import rolesJson from './roles.json';
import type { DemoStudent, Opportunity, Role, RoleId } from './schemas';

/** Looks up a role by id. @throws when the id is unknown. */
export function getRole(roles: readonly Role[], id: RoleId): Role {
  const role = roles.find((r) => r.id === id);
  if (!role) throw new Error(`Unknown role "${id}"`);
  return role;
}

/** All seven roles. */
export const ROLES: readonly Role[] = rolesJson as readonly Role[];

/** Curated recurring opportunities. */
export const OPPORTUNITIES: readonly Opportunity[] = opportunitiesJson as readonly Opportunity[];

/** Riya, the demo student. */
export const DEMO_STUDENT: DemoStudent = demoStudentJson as DemoStudent;
