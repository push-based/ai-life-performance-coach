import { COACHING_STYLES } from '@ai-coach/domain';
import { z } from 'zod';
import {
  BucketFilter,
  IsoDate,
  Mastery,
  ParaBucket,
  Verdict,
  WriteStructureResult,
} from '../shared/schemas.js';

const InvalidSession = z.object({ file: z.string(), error: z.string() });

export type InvalidSession = z.infer<typeof InvalidSession>;

export const ListNotesResult = z.object({
  total: z.number(),
  counts: z
    .record(z.string(), z.number())
    .transform(
      (counts) =>
        Object.fromEntries(
          BucketFilter.options.map((bucket) => [bucket, counts[bucket] ?? 0]),
        ) as Record<BucketFilter, number>,
    ),
  notes: z.array(
    z.object({
      path: z.string(),
      title: z.string(),
      bucket: ParaBucket.nullable(),
      container: z.string().nullable(),
      coachId: z.string().nullable(),
      mastery: Mastery,
      nextReview: IsoDate.nullable(),
    }),
  ),
  invalidSessions: z.array(InvalidSession),
});

export type ListNotesResult = z.infer<typeof ListNotesResult>;

const Style = z.enum(COACHING_STYLES);

export const SessionEntry = z.object({
  session_id: z.string(),
  tier: z.union([z.literal(1), z.literal(2)]),
  date: IsoDate,
  verdict: Verdict,
  gaps: z.array(z.string()),
  next_review: IsoDate,
  style: Style.nullish(),
});

export type SessionEntry = z.infer<typeof SessionEntry>;

export const NoteHistory = z.object({
  mastery: Mastery,
  nextReview: IsoDate.nullable(),
  lastSession: z.string().nullable(),
  sessions: z.number(),
  entries: z.array(SessionEntry),
});

export type NoteHistory = z.infer<typeof NoteHistory>;

export const ReadNoteResult = z.object({
  path: z.string(),
  title: z.string(),
  bucket: ParaBucket.nullable(),
  container: z.string().nullable(),
  raw: z.boolean().optional().default(false),
  concept: z
    .object({
      coreAssertions: z.array(z.string()),
      forbiddenBuzzwords: z.array(z.string()),
      fromNotes: z.array(z.string()),
      passages: z.array(
        z.object({
          quote: z.string(),
          note: z.string(),
          pages: z.string().optional(),
          found: z.boolean(),
          problem: z.string().optional(),
        }),
      ),
      problems: z.array(z.string()),
    })
    .optional(),
  rawRole: z
    .enum(['index', 'chapter'])
    .nullish()
    .transform((role) => role ?? null),
  coachId: z.string().nullable(),
  history: NoteHistory,
  frontmatter: z.record(z.string(), z.unknown()),
  links: z.array(
    z.object({
      kind: z.enum(['wikilink', 'markdown']),
      target: z.string(),
      resolved: z.string().nullable(),
    }),
  ),
  body: z.string(),
});

export type ReadNoteResult = z.infer<typeof ReadNoteResult>;

export const SearchResult = z.array(
  z.object({
    path: z.string(),
    title: z.string(),
    bucket: ParaBucket.nullable(),
    container: z.string().nullable(),
    score: z.number(),
    snippet: z.string(),
  }),
);

export type SearchResult = z.infer<typeof SearchResult>;

export const VaultGraphResult = z.object({
  nodes: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      bucket: ParaBucket.nullable(),
      container: z.string().nullable(),
      coachId: z.string().nullable(),
      mastery: Mastery,
    }),
  ),
  edges: z.array(
    z.object({
      source: z.string(),
      target: z.string(),
      kind: z.enum(['wikilink', 'markdown']),
    }),
  ),
  unresolved: z.array(z.object({ source: z.string(), target: z.string() })),
});

export type VaultGraphResult = z.infer<typeof VaultGraphResult>;

export const DueForReviewResult = z.object({
  today: IsoDate,
  due: z.array(
    z.object({
      path: z.string(),
      title: z.string(),
      concept: z.boolean().optional(),
      coachId: z.string().nullable(),
      nextReview: IsoDate,
      mastery: Mastery,
      firstReview: z.boolean().optional(),
      book: z.string().nullish(),
      group: z.string().nullish(),
    }),
  ),
  unsparred: z.array(
    z.object({
      path: z.string(),
      title: z.string(),
      concept: z.boolean().optional(),
    }),
  ),
  orphaned: z.array(
    z.object({ coachId: z.string(), lastSession: z.string().nullable() }),
  ),
  invalidSessions: z.array(InvalidSession),
});

export type DueForReviewResult = z.infer<typeof DueForReviewResult>;

const StepEvidence = z.object({ date: IsoDate, evidence: z.string() });

const ClimbStepName = z.enum([
  'read',
  'group',
  'generate',
  'retrieve',
  'elaborate',
  'space',
  'teach',
]);

export const ClimbResult = z.array(
  z.object({
    path: z.string(),
    title: z.string(),
    steps: z.object({
      read: StepEvidence.nullable(),
      group: StepEvidence.nullable(),
      generate: StepEvidence.nullable(),
      retrieve: StepEvidence.nullable(),
      elaborate: StepEvidence.nullable(),
      space: StepEvidence.nullable(),
      teach: StepEvidence.nullable(),
    }),
    stored: z.record(ClimbStepName, IsoDate.nullable()).nullable(),
    current: z.boolean(),
    next: ClimbStepName.nullable(),
    skipped: z.array(ClimbStepName),
    spacedPass: StepEvidence.nullable(),
    spacedStyles: z.array(Style).optional().default([]),
    teach: z.object({ ok: z.boolean(), reason: z.string().optional() }),
  }),
);

export type ClimbResult = z.infer<typeof ClimbResult>;

export const RebuildClimbResult = WriteStructureResult.omit({ path: true });

export type RebuildClimbResult = z.infer<typeof RebuildClimbResult>;
