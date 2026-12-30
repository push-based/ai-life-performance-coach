import type {
  DistillMarkOp,
  GraphExpressionKindKey,
  GraphExpressionStatusKey,
  GraphMasteryKey,
  GraphSlideStatusKey,
  GraphWorkstreamStateKey,
  PlanLevelName,
} from '@askesis/vault-view-util';

export interface GraphPageMarkDto {
  page: number;
  mark: 'none' | 'bold' | 'highlight';
  summary: boolean;
  empty: boolean;
}

export interface GraphDistillDto {
  state: 'untouched' | 'in_progress' | 'complete';
  summary: boolean;
  pages: GraphPageMarkDto[];
}

export interface GraphNodeDto {
  id: string;
  title: string;
  label: string;
  bucket: string | null;
  container: string | null;
  project: boolean;
  workstream: boolean;
  workstreamStatus: GraphWorkstreamStateKey | null;
  habitCount: number;
  plan: boolean;
  planLevel: PlanLevelName | null;
  raw: boolean;
  rawRole: 'index' | 'chapter' | 'course-index' | 'lesson' | null;
  concept: boolean;
  expression?: boolean;
  expressionKind?: GraphExpressionKindKey | null;
  expressionStatus?: GraphExpressionStatusKey | null;
  expressionUrl?: string | null;
  repoPath?: string | null;
  publishedOn?: string | null;
  sourceConcepts?: string[] | null;
  sourceRawNotes?: string[] | null;
  directSourceRawNotes?: string[] | null;
  expressionsFrom?: string[] | null;
  slide?: boolean;
  presentation?: string | null;
  slideOrder?: number | null;
  slidePhase?: string | null;
  slideStatus?: GraphSlideStatusKey | null;
  hasPersonalNote?: boolean;
  slideCount?: number | null;
  slidesPrompted?: number | null;
  slidesReady?: number | null;
  book: string | null;
  course: string | null;
  chapterCount: number | null;
  lessonCount: number | null;
  stage: string | null;
  readOn: string | null;
  chaptersComplete: number | null;
  lessonsComplete: number | null;
  notesFrom: string[] | null;
  conceptsFrom: string[] | null;
  distill: GraphDistillDto | null;
  mastery: GraphMasteryKey;
  nextReview: string | null;
}

export interface GraphEdgeDto {
  source: string;
  target: string;
  kind: 'wikilink' | 'markdown' | 'scheduled';
}

export interface VaultGraphDto {
  generatedAt: string;
  vaultName: string;
  nodes: GraphNodeDto[];
  edges: GraphEdgeDto[];
  unresolved: number;
}

export interface VaultNoteBodyDto {
  note: string;
  title: string;
  text: string;
}

export interface BookPageDto {
  note: string;
  title: string;
  page: number;
  text: string;
  chapterSummary: string | null;
  footnotes?: Record<string, string>;
}

export interface MarkPassageRequestDto {
  note: string;
  page: number;
  start: number;
  end: number;
  mark: DistillMarkOp;
  base: string;
}

export interface SaveSummaryRequestDto {
  note: string;
  page: number | null;
  text: string;
  base?: string;
}

export interface DistillMutationResultDto {
  text: string;
}
