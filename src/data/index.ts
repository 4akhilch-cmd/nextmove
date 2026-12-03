/**
 * @module data
 * Typed loaders for the curated JSON. Each loader validates with zod and then
 * checks cross-references (ids, skill subsets, vocabulary), throwing on any
 * problem so bad data can never reach a student.
 */
import { ROLE_IDS, STREAM_CATEGORIES } from '../config';
import assessmentJson from './assessment.json';
import demoStudentJson from './demo-student.json';
import opportunitiesJson from './opportunities.json';
import rolesJson from './roles.json';
import streamsJson from './streams.json';
import {
  AssessmentFileSchema,
  DemoStudentSchema,
  OpportunitiesFileSchema,
  RolesFileSchema,
  StreamsFileSchema,
  type AssessmentQuestion,
  type DemoStudent,
  type Opportunity,
  type Role,
  type RoleId,
  type StreamOption,
} from './schemas';

/** Ids that appear more than once in a list. */
export function findDuplicates(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const id of ids) (seen.has(id) ? dupes : seen).add(id);
  return [...dupes];
}

/** Problems inside one role: duplicate skills and projects using unknown skills. */
function roleInternalIssues(role: Role): string[] {
  const skillIds = new Set(role.skills.map((s) => s.id));
  const issues = findDuplicates(role.skills.map((s) => s.id)).map(
    (id) => `${role.id}: duplicate skill "${id}"`,
  );
  for (const project of role.projects) {
    for (const skill of project.skills.filter((id) => !skillIds.has(id))) {
      issues.push(`${role.id}/${project.id}: unknown skill "${skill}"`);
    }
  }
  return issues;
}

/** Shared skill ids must keep one name across roles so transfers are meaningful. */
function skillNameIssues(roles: readonly Role[]): string[] {
  const names = new Map<string, string>();
  const issues: string[] = [];
  for (const skill of roles.flatMap((r) => r.skills)) {
    const known = names.get(skill.id);
    if (known === undefined) names.set(skill.id, skill.name);
    else if (known !== skill.name) issues.push(`skill "${skill.id}" has two names`);
  }
  return issues;
}

/** Cross-reference problems in validated roles; empty when the data is sound. */
export function findRoleIssues(roles: readonly Role[]): string[] {
  const ids = roles.map((r) => r.id);
  return [
    ...findDuplicates(ids).map((id) => `duplicate role "${id}"`),
    ...ROLE_IDS.filter((id) => !ids.includes(id)).map((id) => `missing role "${id}"`),
    ...findDuplicates(roles.flatMap((r) => r.projects.map((p) => p.id))).map(
      (id) => `duplicate project "${id}"`,
    ),
    ...roles.flatMap(roleInternalIssues),
    ...skillNameIssues(roles),
  ];
}

/** Cross-reference problems in validated opportunities. */
export function findOpportunityIssues(opportunities: readonly Opportunity[]): string[] {
  return findDuplicates(opportunities.map((o) => o.id)).map(
    (id) => `duplicate opportunity "${id}"`,
  );
}

/** Cross-reference problems between the demo student and the roles. */
export function findDemoIssues(demo: DemoStudent, roles: readonly Role[]): string[] {
  const role = roles.find((r) => r.id === demo.profile.targetRole);
  const skillIds = new Set(role?.skills.map((s) => s.id) ?? []);
  const repoNames = new Set(demo.github.repos.map((r) => r.name));
  return [
    ...(role ? [] : [`unknown target role "${demo.profile.targetRole}"`]),
    ...Object.keys(demo.profile.selfRatings)
      .filter((id) => !skillIds.has(id))
      .map((id) => `self-rating for unknown skill "${id}"`),
    ...demo.github.readmeRepos
      .filter((n) => !repoNames.has(n))
      .map((n) => `unknown README repo "${n}"`),
    ...(demo.github.user.login === demo.profile.githubUsername ? [] : ['GitHub login mismatch']),
  ];
}

/** Throws a single readable error when a loader found problems. */
function assertNoIssues(file: string, issues: readonly string[]): void {
  if (issues.length > 0) throw new Error(`Invalid ${file}: ${issues.join('; ')}`);
}

/** Validates raw roles JSON. @throws on schema or cross-reference errors. */
export function loadRoles(raw: unknown): Role[] {
  const roles = RolesFileSchema.parse(raw);
  assertNoIssues('roles.json', findRoleIssues(roles));
  return roles;
}

/** Validates raw opportunities JSON. @throws on schema or cross-reference errors. */
export function loadOpportunities(raw: unknown): Opportunity[] {
  const opportunities = OpportunitiesFileSchema.parse(raw);
  assertNoIssues('opportunities.json', findOpportunityIssues(opportunities));
  return opportunities;
}

/** Validates raw demo-student JSON against the roles. @throws on any error. */
export function loadDemoStudent(raw: unknown, roles: readonly Role[]): DemoStudent {
  const demo = DemoStudentSchema.parse(raw);
  assertNoIssues('demo-student.json', findDemoIssues(demo, roles));
  return demo;
}

/** Looks up a role by id. @throws when the id is unknown. */
export function getRole(roles: readonly Role[], id: RoleId): Role {
  const role = roles.find((r) => r.id === id);
  if (!role) throw new Error(`Unknown role "${id}"`);
  return role;
}

/** Cross-reference problems in validated post-Class-10 streams. */
export function findStreamIssues(streams: readonly StreamOption[]): string[] {
  const categories = new Set(streams.map((s) => s.category));
  return [
    ...findDuplicates(streams.map((s) => s.id)).map((id) => `duplicate stream "${id}"`),
    ...STREAM_CATEGORIES.filter((cat) => !categories.has(cat)).map(
      (cat) => `missing stream category "${cat}"`,
    ),
    ...findDuplicates(streams.flatMap((s) => s.routes.map((r) => r.id))).map(
      (id) => `duplicate route "${id}"`,
    ),
    ...findDuplicates(
      streams.flatMap((s) => s.routes.flatMap((r) => r.careers.map((c) => c.id))),
    ).map((id) => `duplicate career "${id}"`),
  ];
}

/** Cross-reference problems in validated assessment questions. */
export function findAssessmentIssues(questions: readonly AssessmentQuestion[]): string[] {
  return [
    ...findDuplicates(questions.map((q) => q.id)).map((id) => `duplicate question "${id}"`),
    ...questions.flatMap((q) =>
      findDuplicates(q.options.map((o) => o.id)).map((id) => `${q.id}: duplicate option "${id}"`),
    ),
  ];
}

/** Validates raw streams JSON. @throws on schema or cross-reference errors. */
export function loadStreams(raw: unknown): StreamOption[] {
  const streams = StreamsFileSchema.parse(raw);
  assertNoIssues('streams.json', findStreamIssues(streams));
  return streams;
}

/** Validates raw assessment JSON. @throws on schema or cross-reference errors. */
export function loadAssessment(raw: unknown): AssessmentQuestion[] {
  const questions = AssessmentFileSchema.parse(raw);
  assertNoIssues('assessment.json', findAssessmentIssues(questions));
  return questions;
}

/** Looks up a stream option by id. @throws when the id is unknown. */
export function getStream(streams: readonly StreamOption[], id: string): StreamOption {
  const found = streams.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown stream "${id}"`);
  return found;
}

/** All seven roles, validated at load time. */
export const ROLES: readonly Role[] = loadRoles(rolesJson);

/** Curated recurring opportunities, validated at load time. */
export const OPPORTUNITIES: readonly Opportunity[] = loadOpportunities(opportunitiesJson);

/** Riya, the demo student, validated at load time. */
export const DEMO_STUDENT: DemoStudent = loadDemoStudent(demoStudentJson, ROLES);

/** Post-Class-10 stream options, validated at load time. */
export const STREAMS: readonly StreamOption[] = loadStreams(streamsJson);

/** 10-question interest + aptitude assessment bank, validated at load time. */
export const ASSESSMENT_QUESTIONS: readonly AssessmentQuestion[] = loadAssessment(assessmentJson);
