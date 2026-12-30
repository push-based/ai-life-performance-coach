import { z } from 'zod';

export const PARA_BUCKETS = [
  'inbox',
  'projects',
  'areas',
  'resources',
  'archive',
] as const;

export const ParaBucket = z.enum(PARA_BUCKETS);

export type ParaBucket = z.infer<typeof ParaBucket>;

export const BucketFilter = z.enum([...PARA_BUCKETS, 'out_of_place']);

export type BucketFilter = z.infer<typeof BucketFilter>;

export const Mastery = z.enum([
  'unsparred',
  'attempted',
  'tier1_passed',
  'tier2_passed',
]);

export type Mastery = z.infer<typeof Mastery>;

export const Verdict = z.enum(['pass', 'fail']);

export type Verdict = z.infer<typeof Verdict>;

export type Tier = 1 | 2;

export const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const WriteStructureResult = z.object({
  path: z.string().nullable(),
  warnings: z.array(z.string()).optional().default([]),
  climbs: z
    .array(z.object({ path: z.string() }).passthrough())
    .optional()
    .default([]),
  versions: z.record(z.string(), z.string()).optional().default({}),
  executed: z.boolean(),
});

export type WriteStructureResult = z.infer<typeof WriteStructureResult>;
