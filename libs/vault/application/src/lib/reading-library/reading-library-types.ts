import type {
  ExpressionKind,
  ExpressionStatus,
  Mastery,
  ReadingFormat,
  ReadingItemStatus,
  ReadingTrack,
} from '@askesis/vault-domain';
import type { LearningProfileView } from '../learning/learning-types.js';
import type { NoteEdit } from '../shared/note-edits.js';

export interface ReadingItemFilter {
  track?: ReadingTrack;
  format?: ReadingFormat;
  status?: ReadingItemStatus;
  year?: number;
  category?: string;
  distill_candidate?: boolean;
}

export interface ReadingNoteRef {
  path: string;
  title: string;
}

export interface ReadingSkillRef {
  path: string;
  title: string;
  track: string;
  mastery: number;
}

export interface ReadingConceptRef {
  path: string;
  title: string;
  completedSteps: number;
  mastery: Mastery;
}

export interface ReadingExpressionRef {
  path: string;
  title: string;
  kind: ExpressionKind | null;
  status: ExpressionStatus;
}

export interface ReadingItemSummary {
  path: string;
  title: string;
  author: string | null;
  track: ReadingTrack;
  format: ReadingFormat;
  status: ReadingItemStatus;
  categories: string[];
  targetYear: number | null;
  finishedYear: number | null;
  rating: number | null;
  currentPage: number | null;
  totalPages: number | null;
  progressPercent: number | null;
  url: string | null;
  estimatedMinutes: number | null;
  distillCandidate: boolean;
  rawSource: ReadingNoteRef | null;
  linkedSkills: ReadingSkillRef[];
  linkedAreas: ReadingNoteRef[];
  linkedGoals: ReadingNoteRef[];
  concepts: ReadingConceptRef[];
  expressions: ReadingExpressionRef[];
  takeaways: string;
  inGraph: boolean;
}

export interface UpsertReadingPlan {
  path: string | null;
  errors: string[];
  warnings: string[];
  edits: NoteEdit[];
  originals: Record<string, string>;
  writes: Record<string, string>;
  created: string[];
}

export interface ReadingLibraryView {
  generatedAt: string;
  profile: LearningProfileView | null;
  items: ReadingItemSummary[];
}
