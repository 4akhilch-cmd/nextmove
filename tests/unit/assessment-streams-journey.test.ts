import { describe, expect, it } from 'vitest';
import { JOURNEY_GRAPH, ROLE_IDS, STREAM_CATEGORIES } from '../../src/config';
import {
  describeRiasecProfile,
  maxPossibleScores,
  riasecToVector,
  scoreAssessment,
} from '../../src/core/assessment';
import { buildJourneyGraph } from '../../src/core/journey';
import { DEFAULT_STREAM_CONSTRAINTS, positiveCosine, rankStreams } from '../../src/core/streams';
import {
  ASSESSMENT_QUESTIONS,
  STREAMS,
  findAssessmentIssues,
  findStreamIssues,
  getStream,
  loadAssessment,
  loadStreams,
} from '../../src/data';
import {
  ASSESSMENT_QUESTIONS as CURATED_ASSESSMENT,
  STREAMS as CURATED_STREAMS,
  getStream as getCuratedStream,
} from '../../src/data/curated';
import type { AssessmentQuestion, StreamOption } from '../../src/data/schemas';

describe('Phase 6 curated data: streams.json and assessment.json', () => {
  it('loads all 12 post-Class-10 streams across every category with official HTTPS URLs', () => {
    expect(STREAMS.length).toBeGreaterThanOrEqual(12);
    expect(CURATED_STREAMS).toHaveLength(STREAMS.length);
    expect(findStreamIssues(STREAMS)).toEqual([]);
    expect(new Set(STREAMS.map((s) => s.category))).toEqual(new Set(STREAM_CATEGORIES));
    expect(getStream(STREAMS, 'inter-mpc').name).toContain('MPC');
    expect(getCuratedStream(CURATED_STREAMS, 'polytechnic-diploma').name).toContain('Polytechnic');
    expect(() => getStream(STREAMS, 'unknown')).toThrow(/Unknown stream/);
    expect(() => getCuratedStream(CURATED_STREAMS, 'unknown')).toThrow(/Unknown stream/);

    for (const stream of STREAMS) {
      expect(stream.sources.every((s) => s.url.startsWith('https://'))).toBe(true);
      expect(stream.tradeOffs.length).toBeGreaterThanOrEqual(2);
      expect(stream.entranceExams.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('loads the 10-question assessment bank and rejects corrupted data', () => {
    expect(ASSESSMENT_QUESTIONS).toHaveLength(10);
    expect(CURATED_ASSESSMENT).toHaveLength(10);
    expect(findAssessmentIssues(ASSESSMENT_QUESTIONS)).toEqual([]);

    const dupStreams = structuredClone(STREAMS) as StreamOption[];
    dupStreams[1] = { ...dupStreams[1]!, id: dupStreams[0]!.id, category: dupStreams[0]!.category };
    expect(findStreamIssues(dupStreams)).toContain(`duplicate stream "${dupStreams[0]!.id}"`);
    expect(() => loadStreams(dupStreams)).toThrow(/Invalid streams\.json/);

    const missingCat = STREAMS.filter((s) => s.category !== 'sports');
    expect(findStreamIssues(missingCat)).toContain('missing stream category "sports"');

    const dupRouteCareer = structuredClone(STREAMS) as StreamOption[];
    dupRouteCareer[1]!.routes[0] = {
      ...dupRouteCareer[1]!.routes[0]!,
      id: dupRouteCareer[0]!.routes[0]!.id,
      careers: [
        {
          ...dupRouteCareer[1]!.routes[0]!.careers[0]!,
          id: dupRouteCareer[0]!.routes[0]!.careers[0]!.id,
        },
      ],
    };
    const rcIssues = findStreamIssues(dupRouteCareer);
    expect(rcIssues.some((m) => m.startsWith('duplicate route'))).toBe(true);
    expect(rcIssues.some((m) => m.startsWith('duplicate career'))).toBe(true);

    const dupQuestions = structuredClone(ASSESSMENT_QUESTIONS) as AssessmentQuestion[];
    dupQuestions[1] = { ...dupQuestions[1]!, id: dupQuestions[0]!.id };
    dupQuestions[0]!.options[1] = {
      ...dupQuestions[0]!.options[1]!,
      id: dupQuestions[0]!.options[0]!.id,
    };
    const qIssues = findAssessmentIssues(dupQuestions);
    expect(qIssues).toContain(`duplicate question "${dupQuestions[0]!.id}"`);
    expect(qIssues).toContain(
      `${dupQuestions[0]!.id}: duplicate option "${dupQuestions[0]!.options[0]!.id}"`,
    );
    expect(() => loadAssessment(dupQuestions)).toThrow(/Invalid assessment\.json/);
  });
});

describe('core/assessment', () => {
  it('scores complete, partial, and empty answers into normalised 6-dimension profiles', () => {
    const maxes = maxPossibleScores(ASSESSMENT_QUESTIONS);
    expect(Object.values(maxes).every((v) => v > 0)).toBe(true);

    const empty = scoreAssessment(ASSESSMENT_QUESTIONS, {});
    expect(empty.complete).toBe(false);
    expect(empty.answeredCount).toBe(0);
    expect(riasecToVector(empty.normalised)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(describeRiasecProfile(empty)).toContain('Complete the 10-question check');

    // Empty question bank edge case
    const zeroBank = scoreAssessment([], {});
    expect(zeroBank.complete).toBe(false);
    expect(zeroBank.normalised).toEqual({ R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 });

    // Strong investigative/analytical choices
    const analyticalAnswers: Record<string, string> = {
      'q1-weekend-project': 'b',
      'q2-school-strength': 'a',
      'q3-problem-style': 'a',
      'q4-work-environment': 'b',
      'q5-learning-mode': 'b',
      'q6-aptitude-numbers': 'b',
      'q7-team-role': 'b',
      'q8-discipline-routine': 'c',
      'q9-impact-goal': 'a',
      'q10-decision-check': 'b',
    };
    const profile = scoreAssessment(ASSESSMENT_QUESTIONS, analyticalAnswers);
    expect(profile.complete).toBe(true);
    expect(profile.answeredCount).toBe(10);
    expect(profile.topDimensions[0]).toBe('I');
    expect(profile.normalised.I).toBeGreaterThan(0.75);
    expect(describeRiasecProfile(profile)).toContain('Investigative');

    // Unknown option IDs are ignored safely
    const partial = scoreAssessment(ASSESSMENT_QUESTIONS, {
      'q1-weekend-project': 'z',
      'q2-school-strength': 'a',
    });
    expect(partial.answeredCount).toBe(1);
    expect(partial.complete).toBe(false);
  });
});

describe('core/streams', () => {
  it('computes positiveCosine edge cases cleanly', () => {
    expect(positiveCosine([1, 0], [1, 0])).toBe(1);
    expect(positiveCosine([1, 0], [0, 1])).toBe(0);
    expect(positiveCosine([], [])).toBe(0);
    expect(positiveCosine([1, 2], [1])).toBe(0);
    expect(positiveCosine([0, 0], [1, 1])).toBe(0);
  });

  it('ranks streams by RIASEC cosine fit blended with budget, earning timeline and relocation constraints', () => {
    // Practical hands-on student needing fast earning and low budget -> ITI / Polytechnic rank top
    const handsOnProfile = scoreAssessment(ASSESSMENT_QUESTIONS, {
      'q1-weekend-project': 'a',
      'q2-school-strength': 'd',
      'q3-problem-style': 'a',
      'q4-work-environment': 'a',
      'q5-learning-mode': 'a',
      'q6-aptitude-numbers': 'a',
      'q7-team-role': 'b',
      'q8-discipline-routine': 'a',
      'q9-impact-goal': 'a',
      'q10-decision-check': 'a',
    });
    const fastLowBudget = rankStreams(STREAMS, handsOnProfile, {
      budget: 'low',
      maxYearsToEarn: 3,
      willingToRelocate: false,
    });
    const top2Ids = fastLowBudget.slice(0, 2).map((r) => r.stream.id);
    expect(top2Ids).toContain('polytechnic-diploma');
    expect(top2Ids).toContain('iti-trades');

    // Verify relocation & budget trade-off reasons appear for residential/flexible options
    const design = fastLowBudget.find((r) => r.stream.id === 'design-pathway')!;
    expect(design.reasons.some((r) => r.includes('relocating'))).toBe(true);
    expect(design.reasons.some((r) => r.includes('budget'))).toBe(true);

    // Creative student with flexible budget -> Design / Arts rank at top
    const creativeProfile = scoreAssessment(ASSESSMENT_QUESTIONS, {
      'q1-weekend-project': 'c',
      'q2-school-strength': 'c',
      'q3-problem-style': 'b',
      'q4-work-environment': 'c',
      'q5-learning-mode': 'a',
      'q6-aptitude-numbers': 'c',
      'q7-team-role': 'c',
      'q8-discipline-routine': 'b',
      'q9-impact-goal': 'c',
      'q10-decision-check': 'c',
    });
    const creativeRanked = rankStreams(STREAMS, creativeProfile, DEFAULT_STREAM_CONSTRAINTS);
    expect(['design-pathway', 'arts-music']).toContain(creativeRanked[0]!.stream.id);

    // Deterministic tie-breaking with empty profile
    const zeroRanked = rankStreams(STREAMS, scoreAssessment(ASSESSMENT_QUESTIONS, {}), {
      budget: 'low',
      maxYearsToEarn: 2,
      willingToRelocate: true,
    });
    expect(zeroRanked).toHaveLength(STREAMS.length);
  });
});

describe('core/journey', () => {
  const sampleProfile = scoreAssessment(ASSESSMENT_QUESTIONS, {
    'q1-weekend-project': 'b',
    'q2-school-strength': 'a',
    'q3-problem-style': 'a',
    'q4-work-environment': 'b',
    'q5-learning-mode': 'b',
    'q6-aptitude-numbers': 'b',
    'q7-team-role': 'b',
    'q8-discipline-routine': 'c',
    'q9-impact-goal': 'a',
    'q10-decision-check': 'b',
  });
  const ranked = rankStreams(STREAMS, sampleProfile, DEFAULT_STREAM_CONSTRAINTS);

  it('produces a deterministic, serialisable 80-150 node graph with stable ids and no pixel coordinates', () => {
    const graphA = buildJourneyGraph({
      stage: 'class10',
      streams: STREAMS,
      rankedStreams: ranked,
      chosenStreamId: 'inter-mpc',
      targetRole: 'backend',
    });
    const graphB = buildJourneyGraph({
      stage: 'class10',
      streams: STREAMS,
      rankedStreams: ranked,
      chosenStreamId: 'inter-mpc',
      targetRole: 'backend',
    });

    expect(JSON.stringify(graphA)).toBe(JSON.stringify(graphB));
    expect(graphA.stats.totalNodes).toBeGreaterThanOrEqual(JOURNEY_GRAPH.minNodes);
    expect(graphA.stats.totalNodes).toBeLessThanOrEqual(JOURNEY_GRAPH.maxNodes);

    const nodeIds = new Set(graphA.nodes.map((n) => n.id));
    expect(nodeIds.size).toBe(graphA.nodes.length);
    for (const edge of graphA.edges) {
      expect(nodeIds.has(edge.from)).toBe(true);
      expect(nodeIds.has(edge.to)).toBe(true);
    }
    for (const node of graphA.nodes) {
      expect('x' in node).toBe(false);
      expect('y' in node).toBe(false);
    }

    // All 8 stream categories and all 7 roles.json roleIds are represented
    const streamCats = new Set(
      graphA.nodes.filter((n) => n.stage === 'stream').map((n) => n.category),
    );
    expect(streamCats).toEqual(new Set(STREAM_CATEGORIES));
    const roleIds = new Set(graphA.nodes.map((n) => n.roleId).filter(Boolean));
    for (const id of ROLE_IDS) expect(roleIds.has(id)).toBe(true);
  });

  it('positions currentNodeId, chosenPath, and node statuses accurately for all three starting stages', () => {
    // 1) class10: starts at start-class10
    const g10 = buildJourneyGraph({
      stage: 'class10',
      streams: STREAMS,
      rankedStreams: ranked,
      chosenStreamId: 'polytechnic-diploma',
      targetRole: 'backend',
    });
    expect(g10.currentNodeId).toBe('start-class10');
    expect(g10.chosenPath).toEqual([
      'start-class10',
      'stream:polytechnic-diploma',
      'route:ecet-lateral-btech',
      'career:lateral-software-eng',
      'milestone:lateral-software-eng',
    ]);
    expect(g10.nodes.find((n) => n.id === 'start-class10')?.status).toBe('current');
    expect(g10.nodes.find((n) => n.id === 'stream:polytechnic-diploma')?.status).toBe('chosen');
    expect(g10.nodes.some((n) => n.status === 'fits')).toBe(true);
    expect(g10.edges.filter((e) => e.onChosenPath)).toHaveLength(4);

    // 2) intermediate: starts at stream node, root is explored
    const gInter = buildJourneyGraph({
      stage: 'intermediate',
      streams: STREAMS,
      rankedStreams: ranked,
      chosenStreamId: 'defence-nda',
    });
    expect(gInter.currentNodeId).toBe('stream:defence-nda');
    expect(gInter.nodes.find((n) => n.id === 'start-class10')?.status).toBe('explored');
    expect(gInter.nodes.find((n) => n.id === 'stream:defence-nda')?.status).toBe('current');
    expect(gInter.nodes.find((n) => n.id === gInter.chosenPath[2])?.status).toBe('chosen');

    // 3) college: starts mid-graph on the degree node matching targetRole
    const gCollege = buildJourneyGraph({
      stage: 'college',
      streams: STREAMS,
      targetRole: 'backend',
    });
    expect(gCollege.currentNodeId).toBe('route:btech-cs');
    expect(gCollege.nodes.find((n) => n.id === 'start-class10')?.status).toBe('explored');
    expect(gCollege.nodes.find((n) => n.id === 'stream:inter-mpc')?.status).toBe('explored');
    expect(gCollege.nodes.find((n) => n.id === 'route:btech-cs')?.status).toBe('current');
    expect(gCollege.nodes.find((n) => n.id === 'career:role-backend')?.status).toBe('chosen');
    expect(gCollege.nodes.find((n) => n.id === 'milestone:role-backend')?.status).toBe('chosen');

    // Empty streams edge case
    const gEmpty = buildJourneyGraph({ stage: 'class10', streams: [] });
    expect(gEmpty.currentNodeId).toBe('start-class10');
    expect(gEmpty.chosenPath).toEqual(['start-class10']);
    expect(gEmpty.nodes).toHaveLength(1);
  });
});
