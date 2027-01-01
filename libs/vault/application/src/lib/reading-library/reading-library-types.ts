import type {
  ExpressionKind,
  ExpressionStatus,
  ImportedReadingRecord,
  ImportReadingFormat,
  Mastery,
  ReadingAnalytics,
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
  version: string;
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

export interface ImportReadingInput {
  format: ImportReadingFormat;
  content?: string;
  records?: ImportedReadingRecord[];
  defaultTrack?: ReadingTrack;
}

export interface ImportReadingItemPreview {
  path: string;
  title: string;
  author: string | null;
  track: ReadingTrack;
  format: ReadingFormat;
  status: ReadingItemStatus;
  inferredTrack: boolean;
  warnings: string[];
}

export interface ImportReadingDuplicate {
  title: string;
  author: string | null;
  reason: 'existing' | 'duplicate-in-batch' | 'path-collision';
  existingPath?: string;
}

export interface ImportReadingPlan {
  toCreate: ImportReadingItemPreview[];
  skippedDuplicates: ImportReadingDuplicate[];
  errors: string[];
  warnings: string[];
  edits: NoteEdit[];
  originals: Record<string, string>;
  writes: Record<string, string>;
  created: string[];
}

export interface ReadingOperationalPatch {
  status?: ReadingItemStatus;
  currentPage?: number | null;
  totalPages?: number | null;
  rating?: number | null;
  distillCandidate?: boolean;
  finishedYear?: number | null;
}

export interface ReadingOperationalUpdatePlan {
  path: string | null;
  errors: string[];
  warnings: string[];
  edits: NoteEdit[];
  originals: Record<string, string>;
  writes: Record<string, string>;
  created: string[];
  changed: boolean;
}

export type ReadingOperationalUpdateResult =
  | {
      ok: true;
      item: ReadingItemSummary;
      analytics: ReadingAnalytics;
    }
  | {
      ok: false;
      status: 400 | 404 | 409;
      error: string;
      latest?: ReadingItemSummary;
    };

export interface ReadingLibraryView {
  generatedAt: string;
  profile: LearningProfileView | null;
  items: ReadingItemSummary[];
  analytics: ReadingAnalytics;
}
