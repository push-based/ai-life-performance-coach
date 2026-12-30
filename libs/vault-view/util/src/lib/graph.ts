export type GraphBucketKey =
  | 'inbox'
  | 'projects'
  | 'workstreams'
  | 'project-notes'
  | 'areas'
  | 'resources'
  | 'plans'
  | 'archive'
  | 'none';

export type GraphKindKey = 'note' | 'concept' | 'raw' | 'plan' | 'expression';

export type GraphLensKey = 'all' | 'learning' | 'expression' | 'execution';

export type GraphExpressionKindKey =
  'blog' | 'linkedin' | 'x' | 'article' | 'presentation';

export type GraphExpressionStatusKey = 'draft' | 'published';

export type GraphSlideStatusKey = 'idea' | 'prompted' | 'ready';

export type GraphWorkstreamStateKey =
  'draft' | 'ready' | 'in-progress' | 'finished' | 'migrated';

export type GraphMasteryKey =
  'unsparred' | 'attempted' | 'tier1_passed' | 'tier2_passed';

export const GRAPH_BUCKETS: readonly [GraphBucketKey, string][] = [
  ['inbox', 'Inbox'],
  ['projects', 'Projects'],
  ['workstreams', 'Workstreams'],
  ['project-notes', 'Project notes'],
  ['areas', 'Areas'],
  ['resources', 'Resources'],
  ['plans', 'Plans'],
  ['archive', 'Archive'],
  ['none', 'Out of place'],
];

export const GRAPH_KINDS: readonly [GraphKindKey, string, string][] = [
  ['note', 'Notes', ''],
  ['concept', 'Concept notes', 'dia'],
  ['raw', 'Raw resources', 'sq'],
  ['plan', 'Plans', 'hex'],
  ['expression', 'Expressions', 'pill'],
];

export const GRAPH_LENSES: readonly [GraphLensKey, string][] = [
  ['all', 'All (Folded)'],
  ['learning', 'Learning'],
  ['expression', 'Expression'],
  ['execution', 'Execution'],
];

export const GRAPH_EXPRESSION_KINDS: readonly [
  GraphExpressionKindKey,
  string,
][] = [
  ['blog', 'Blog'],
  ['linkedin', 'LinkedIn'],
  ['x', 'X'],
  ['article', 'Article'],
  ['presentation', 'Presentation'],
];

export const GRAPH_PLAN_LEVELS: readonly [string, string][] = [
  ['year', 'Yearly'],
  ['quarter', 'Quarterly'],
  ['month', 'Monthly'],
  ['week', 'Weekly'],
  ['day', 'Daily'],
];

export const GRAPH_PLAN_LEVEL_RADIUS: Record<string, number> = {
  year: 14,
  quarter: 12,
  month: 10,
  week: 8,
  day: 6,
};

export const GRAPH_PLAN_LEVEL_GLYPH: Record<string, string> = {
  year: 'Y',
  quarter: 'Q',
  month: 'M',
  week: 'W',
  day: 'D',
};

export const GRAPH_WORKSTREAM_STATES: readonly [
  GraphWorkstreamStateKey,
  string,
][] = [
  ['draft', 'Draft'],
  ['ready', 'Ready for start'],
  ['in-progress', 'In progress'],
  ['finished', 'Finished'],
  ['migrated', 'Migrated to Intermediate Packet'],
];

export const GRAPH_MASTERY: readonly [GraphMasteryKey, string][] = [
  ['unsparred', 'Unsparred'],
  ['attempted', 'Attempted'],
  ['tier1_passed', 'Tier 1 passed'],
  ['tier2_passed', 'Tier 2 passed'],
];

export const GRAPH_MASTERY_RING: Partial<Record<GraphMasteryKey, string>> = {
  attempted: 'var(--attempted)',
  tier1_passed: 'var(--tier1)',
  tier2_passed: 'var(--tier2)',
};

export const GRAPH_STAGES: readonly [string, string][] = [
  ['unread', 'Not read yet'],
  ['read', 'Read'],
  ['notes', 'Notes'],
  ['distilling', 'Distilling'],
  ['distilled', 'Distilled'],
  ['concepts', 'Concepts'],
];

export const GRAPH_STAGE_FILL: Record<string, string> = {
  unread: 'var(--untouched)',
  read: 'var(--resources)',
  notes: 'var(--resources)',
  distilling: 'var(--bold)',
  distilled: 'var(--complete)',
  concepts: 'var(--complete)',
};

export const GRAPH_MARK_FILL: Record<string, string> = {
  none: 'var(--untouched)',
  bold: 'var(--bold)',
  highlight: 'var(--highlight)',
};

export const GRAPH_CHAPTER_STATE_LABEL: Record<string, string> = {
  untouched: 'Not started',
  in_progress: 'In progress',
  complete: 'Complete',
};

export interface GraphNodeLike {
  bucket: string | null;
  project: boolean;
  workstream: boolean;
  workstreamStatus: GraphWorkstreamStateKey | null;
  habitCount?: number;
  plan: boolean;
  planLevel: string | null;
  raw: boolean;
  rawRole: 'index' | 'chapter' | 'course-index' | 'lesson' | null;
  concept: boolean;
  expression?: boolean;
  expressionKind?: GraphExpressionKindKey | null;
  expressionStatus?: GraphExpressionStatusKey | null;
  slide?: boolean;
  presentation?: string | null;
  slideOrder?: number | null;
  slidePhase?: string | null;
  slideStatus?: GraphSlideStatusKey | null;
  hasPersonalNote?: boolean;
  slideCount?: number | null;
  slidesPrompted?: number | null;
  slidesReady?: number | null;
  course?: string | null;
  stage: string | null;
  distill: {
    state: 'untouched' | 'in_progress' | 'complete';
    summary: boolean;
    pages: { page: number; mark: string; summary: boolean; empty: boolean }[];
  } | null;
}

export function labelOf(
  list: readonly (readonly [string, string, ...unknown[]])[],
  key: string | null | undefined,
): string {
  if (!key) return '';
  return list.find(([k]) => k === key)?.[1] ?? key;
}

export function bucketOfNode(n: GraphNodeLike): GraphBucketKey {
  if (n.rawRole === 'course-index' || n.rawRole === 'lesson') {
    return 'resources';
  }
  if (n.expression || n.slide) {
    return (n.bucket as GraphBucketKey | null) || 'none';
  }
  if (n.workstream && n.bucket === 'projects') return 'workstreams';
  if (n.plan) return 'plans';
  if (n.bucket === 'projects' && !n.project) return 'project-notes';
  return (n.bucket as GraphBucketKey | null) || 'none';
}

export function kindOfNode(n: GraphNodeLike): GraphKindKey {
  if (n.expression || n.slide) return 'expression';
  if (n.concept) return 'concept';
  if (n.raw) return 'raw';
  if (n.plan) return 'plan';
  return 'note';
}

export function chapterFillOf(n: GraphNodeLike): string | null {
  const d = n.distill;
  if (!d) return null;
  if (d.state === 'complete') return 'var(--complete)';
  const mark = d.pages.some((p) => p.mark === 'highlight')
    ? 'highlight'
    : d.pages.some((p) => p.mark === 'bold')
      ? 'bold'
      : 'none';
  return GRAPH_MARK_FILL[mark];
}

export function workstreamFillOf(
  status: GraphWorkstreamStateKey | null,
): string {
  return status ? `var(--ws-${status})` : 'var(--workstreams)';
}

export function planRadiusOf(level: string | null | undefined): number {
  return (level && GRAPH_PLAN_LEVEL_RADIUS[level]) || 8;
}

export function planGlyphOf(level: string | null | undefined): string {
  return (level && GRAPH_PLAN_LEVEL_GLYPH[level]) || 'P';
}

export function entityKindLabelOf(n: GraphNodeLike): string {
  if (n.slide) return 'Slide';
  if (n.expression) {
    if (n.expressionKind === 'blog') return 'Blog post';
    if (n.expressionKind === 'linkedin') return 'LinkedIn post';
    if (n.expressionKind === 'x') return 'X post';
    if (n.expressionKind === 'article') return 'Article';
    if (n.expressionKind === 'presentation') return 'Presentation';
    return 'Expression';
  }
  if (n.rawRole === 'index') return 'Book';
  if (n.rawRole === 'chapter') return 'Chapter';
  if (n.rawRole === 'course-index') return 'Video course';
  if (n.rawRole === 'lesson') return 'Lesson';
  if (n.concept) return 'Concept note';
  if (n.raw) return 'Raw resource';
  if (n.workstream && n.bucket === 'projects') {
    return (n.habitCount ?? 0) > 0 ? 'Habit workstream' : 'Workstream';
  }
  if (n.project) return 'Project';
  if (n.bucket === 'areas') {
    return (n.habitCount ?? 0) > 0 ? 'Habit area' : 'Area';
  }
  if (n.plan) {
    return n.planLevel
      ? `${labelOf(GRAPH_PLAN_LEVELS, n.planLevel)} plan`
      : 'Plan';
  }
  if (bucketOfNode(n) === 'project-notes') return 'Project note';
  if ((n.habitCount ?? 0) > 0) return 'Habit note';
  return 'Note';
}

export function nodeMatchesLens(
  n: GraphNodeLike,
  lens: GraphLensKey,
  isBookLinked = false,
  isExpressionLineage = false,
): boolean {
  if (lens === 'all') return true;
  if (lens === 'learning') {
    return Boolean(
      n.raw ||
      n.concept ||
      n.expression ||
      n.slide ||
      n.bucket === 'resources' ||
      isBookLinked,
    );
  }
  if (lens === 'expression') {
    return Boolean(n.expression || n.slide || isExpressionLineage);
  }
  if (n.expression || n.slide) return false;
  if (n.rawRole === 'course-index' || n.rawRole === 'lesson') return false;
  return Boolean(
    n.project ||
    n.workstream ||
    n.plan ||
    n.bucket === 'projects' ||
    n.bucket === 'areas' ||
    (n.habitCount ?? 0) > 0,
  );
}

export function fillOfNode(n: GraphNodeLike): string {
  if (n.slide) {
    if (n.slideStatus === 'ready') return 'var(--complete)';
    if (n.slideStatus === 'prompted') return 'var(--bold)';
    return 'var(--expression)';
  }
  if (n.expression) return 'var(--expression)';
  if (n.rawRole === 'course-index' || n.rawRole === 'lesson') {
    return 'var(--courses)';
  }
  if (n.rawRole === 'index' && n.stage) {
    return GRAPH_STAGE_FILL[n.stage] ?? 'var(--resources)';
  }
  const ch = chapterFillOf(n);
  if (ch) return ch;
  if (n.plan) {
    return n.planLevel ? `var(--plan-${n.planLevel})` : 'var(--plans)';
  }
  if (n.workstream && n.bucket === 'projects') {
    return workstreamFillOf(n.workstreamStatus);
  }
  return `var(--${bucketOfNode(n)})`;
}
