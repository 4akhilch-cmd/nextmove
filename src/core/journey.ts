/**
 * @module core/journey
 * Builds the deterministic, JSON-serialisable Class 10 -> first job landscape
 * graph (`{ nodes, edges, currentNodeId, chosenPath }`). Covers all post-Class-10
 * categories (Intermediate, Polytechnic, ITI, Vocational, Sports, Arts/Music,
 * Design, Defence) -> degrees/routes -> career families (connected to `roles.json`)
 * -> first-job milestones, with stable IDs and `(depth, order)` layout hints
 * (no pixel coordinates).
 */
import { JOURNEY_GRAPH, STREAM_RANKING } from '../config';
import type { EducationStage, RoleId, StreamCategory, StreamOption } from '../data/schemas';
import type { RankedStream } from './streams';

/** Graph depth stage from Class 10 root to first-job milestone. */
export type JourneyNodeStage = 'class10' | 'stream' | 'route' | 'career' | 'milestone';

/** Semantic status of each node relative to the student's stage and choices. */
export type JourneyNodeStatus = 'explored' | 'fits' | 'chosen' | 'current' | 'future';

/** Category tag for styling/filtering branches in the branching-map UI. */
export type JourneyNodeCategory = StreamCategory | 'root';

/** One node in the Class 10 -> first job landscape graph (no pixel coordinates). */
export interface JourneyNode {
  readonly id: string;
  readonly label: string;
  readonly stage: JourneyNodeStage;
  readonly category: JourneyNodeCategory;
  readonly depth: 0 | 1 | 2 | 3 | 4;
  readonly order: number;
  readonly status: JourneyNodeStatus;
  readonly fitScore?: number;
  readonly streamId?: string;
  readonly roleId?: RoleId;
}

/** One directed edge connecting adjacent depth levels in the journey graph. */
export interface JourneyEdge {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly onChosenPath: boolean;
}

/** Inputs to {@link buildJourneyGraph}. Works for `class10`, `intermediate` or `college`. */
export interface JourneyGraphInput {
  readonly stage: EducationStage;
  readonly streams: readonly StreamOption[];
  readonly rankedStreams?: readonly RankedStream[];
  readonly chosenStreamId?: string | null;
  readonly targetRole?: RoleId | null;
}

/** Complete serialisable journey graph with "you are here" and chosen path. */
export interface JourneyGraph {
  readonly nodes: readonly JourneyNode[];
  readonly edges: readonly JourneyEdge[];
  readonly currentNodeId: string;
  readonly chosenPath: readonly string[];
  readonly stats: {
    readonly totalNodes: number;
    readonly byDepth: readonly [number, number, number, number, number];
  };
}

interface PathResolution {
  readonly chosenStream: StreamOption | null;
  readonly chosenPath: readonly string[];
  readonly currentNodeId: string;
  readonly exploredIds: ReadonlySet<string>;
}

/** Finds the stream matching an explicit choice, target role, or top ranked fit. */
function resolveChosenStream(input: JourneyGraphInput): StreamOption | null {
  if (input.chosenStreamId) {
    const explicit = input.streams.find((s) => s.id === input.chosenStreamId);
    if (explicit) return explicit;
  }
  if (input.stage === 'college' && input.targetRole) {
    const byRole = input.streams.find((s) =>
      s.routes.some((r) => r.careers.some((c) => c.linkedRoleId === input.targetRole)),
    );
    if (byRole) return byRole;
  }
  const topRanked = input.rankedStreams?.[0]?.stream;
  return topRanked ?? input.streams[0] ?? null;
}

/** Determines current node and explored ancestor nodes for a starting stage. */
function stageAnchor(
  stage: EducationStage,
  streamNodeId: string,
  routeNodeId: string | null,
): { currentNodeId: string; exploredIds: ReadonlySet<string> } {
  if (stage === 'college' && routeNodeId) {
    return {
      currentNodeId: routeNodeId,
      exploredIds: new Set([JOURNEY_GRAPH.rootId, streamNodeId]),
    };
  }
  if (stage === 'intermediate') {
    return { currentNodeId: streamNodeId, exploredIds: new Set([JOURNEY_GRAPH.rootId]) };
  }
  return { currentNodeId: JOURNEY_GRAPH.rootId, exploredIds: new Set() };
}

/** Resolves the 5-node chosen chain (root -> stream -> route -> career -> milestone) and current node. */
function resolvePath(input: JourneyGraphInput): PathResolution {
  const chosenStream = resolveChosenStream(input);
  if (!chosenStream) {
    return {
      chosenStream: null,
      chosenPath: [JOURNEY_GRAPH.rootId],
      currentNodeId: JOURNEY_GRAPH.rootId,
      exploredIds: new Set(),
    };
  }
  const matchingRoute =
    (input.targetRole
      ? chosenStream.routes.find((r) => r.careers.some((c) => c.linkedRoleId === input.targetRole))
      : undefined) ?? chosenStream.routes[0];
  const matchingCareer =
    (input.targetRole
      ? matchingRoute?.careers.find((c) => c.linkedRoleId === input.targetRole)
      : undefined) ?? matchingRoute?.careers[0];
  const streamNodeId = `stream:${chosenStream.id}`;
  const routeNodeId = matchingRoute ? `route:${matchingRoute.id}` : null;
  const careerNodeId = matchingCareer ? `career:${matchingCareer.id}` : null;
  const milestoneNodeId = matchingCareer ? `milestone:${matchingCareer.id}` : null;
  const chosenPath = [
    JOURNEY_GRAPH.rootId,
    streamNodeId,
    routeNodeId,
    careerNodeId,
    milestoneNodeId,
  ].filter((id): id is string => id !== null);
  return { chosenStream, chosenPath, ...stageAnchor(input.stage, streamNodeId, routeNodeId) };
}

/** Determines the semantic status tag for one node. */
function nodeStatus(
  id: string,
  path: PathResolution,
  chosenSet: ReadonlySet<string>,
  fitsStreamIds: ReadonlySet<string>,
  streamId?: string,
): JourneyNodeStatus {
  if (id === path.currentNodeId) return 'current';
  if (path.exploredIds.has(id)) return 'explored';
  if (chosenSet.has(id)) return 'chosen';
  if (streamId !== undefined && fitsStreamIds.has(streamId)) return 'fits';
  return 'future';
}

interface GraphBuildCtx {
  readonly orders: [number, number, number, number, number];
  readonly nodes: JourneyNode[];
  readonly edges: JourneyEdge[];
  readonly path: PathResolution;
  readonly chosenSet: ReadonlySet<string>;
  readonly fitsStreamIds: ReadonlySet<string>;
  readonly fitByStreamId: ReadonlyMap<string, number>;
}

/** Appends a directed edge and flags whether both endpoints lie on the chosen path. */
function pushEdge(ctx: GraphBuildCtx, from: string, to: string): void {
  ctx.edges.push({
    id: `edge:${from}->${to}`,
    from,
    to,
    onChosenPath: ctx.chosenSet.has(from) && ctx.chosenSet.has(to),
  });
}

/** Appends a career node (depth 3) and its first-job milestone node (depth 4). */
function appendCareerPair(
  ctx: GraphBuildCtx,
  stream: StreamOption,
  routeNodeId: string,
  career: StreamOption['routes'][number]['careers'][number],
): void {
  const careerId = `career:${career.id}`;
  const milestoneId = `milestone:${career.id}`;
  const roleTag = career.linkedRoleId ? { roleId: career.linkedRoleId } : {};
  ctx.nodes.push({
    id: careerId,
    label: career.title,
    stage: 'career',
    category: stream.category,
    depth: 3,
    order: ctx.orders[3]++,
    status: nodeStatus(careerId, ctx.path, ctx.chosenSet, ctx.fitsStreamIds),
    streamId: stream.id,
    ...roleTag,
  });
  pushEdge(ctx, routeNodeId, careerId);
  ctx.nodes.push({
    id: milestoneId,
    label: career.milestone,
    stage: 'milestone',
    category: stream.category,
    depth: 4,
    order: ctx.orders[4]++,
    status: nodeStatus(milestoneId, ctx.path, ctx.chosenSet, ctx.fitsStreamIds),
    streamId: stream.id,
    ...roleTag,
  });
  pushEdge(ctx, careerId, milestoneId);
}

/** Builds all stream, route, career and milestone nodes plus connecting edges. */
function appendStreamSubtree(ctx: GraphBuildCtx, stream: StreamOption): void {
  const streamNodeId = `stream:${stream.id}`;
  const fitScore = ctx.fitByStreamId.get(stream.id);
  ctx.nodes.push({
    id: streamNodeId,
    label: stream.name,
    stage: 'stream',
    category: stream.category,
    depth: 1,
    order: ctx.orders[1]++,
    status: nodeStatus(streamNodeId, ctx.path, ctx.chosenSet, ctx.fitsStreamIds, stream.id),
    ...(fitScore !== undefined ? { fitScore } : {}),
    streamId: stream.id,
  });
  pushEdge(ctx, JOURNEY_GRAPH.rootId, streamNodeId);
  for (const route of stream.routes) {
    const routeNodeId = `route:${route.id}`;
    ctx.nodes.push({
      id: routeNodeId,
      label: route.title,
      stage: 'route',
      category: stream.category,
      depth: 2,
      order: ctx.orders[2]++,
      status: nodeStatus(routeNodeId, ctx.path, ctx.chosenSet, ctx.fitsStreamIds, stream.id),
      streamId: stream.id,
    });
    pushEdge(ctx, streamNodeId, routeNodeId);
    for (const career of route.careers) {
      appendCareerPair(ctx, stream, routeNodeId, career);
    }
  }
}

/** Builds the complete Class 10 -> first job landscape graph for any starting stage. */
export function buildJourneyGraph(input: JourneyGraphInput): JourneyGraph {
  const path = resolvePath(input);
  const chosenSet = new Set(path.chosenPath);
  const fitByStreamId = new Map<string, number>(
    (input.rankedStreams ?? []).map((r) => [r.stream.id, r.fitPercent]),
  );
  const fitsStreamIds = new Set<string>(
    (input.rankedStreams ?? [])
      .filter((r) => r.fitPercent >= STREAM_RANKING.highFitThreshold)
      .map((r) => r.stream.id),
  );
  const orders: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  const ctx: GraphBuildCtx = {
    orders,
    nodes: [
      {
        id: JOURNEY_GRAPH.rootId,
        label: JOURNEY_GRAPH.rootLabel,
        stage: 'class10',
        category: 'root',
        depth: 0,
        order: orders[0]++,
        status: nodeStatus(JOURNEY_GRAPH.rootId, path, chosenSet, fitsStreamIds),
      },
    ],
    edges: [],
    path,
    chosenSet,
    fitsStreamIds,
    fitByStreamId,
  };
  for (const stream of input.streams) appendStreamSubtree(ctx, stream);
  return {
    nodes: ctx.nodes,
    edges: ctx.edges,
    currentNodeId: path.currentNodeId,
    chosenPath: path.chosenPath,
    stats: { totalNodes: ctx.nodes.length, byDepth: ctx.orders },
  };
}
