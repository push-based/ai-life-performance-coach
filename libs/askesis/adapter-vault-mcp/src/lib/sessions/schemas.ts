import { z } from 'zod';
import { IsoDate } from '../shared/schemas.js';

export const Tier2Payload = z.strictObject({
  items: z.array(
    z.strictObject({
      challenge: z.string(),
      answer: z.string(),
      core_assertions: z.array(z.string()).optional(),
    }),
  ),
});

export type Tier2Payload = z.infer<typeof Tier2Payload>;

export const RecordSessionResult = z.object({
  executed: z.boolean(),
  session_id: z.string(),
  session_file: z.string().nullable(),
  new_askesis_ids: z.array(
    z.object({ path: z.string(), askesis_id: z.string() }),
  ),
  items: z.array(
    z.object({
      note: z.string(),
      askesis_id: z.string().nullable(),
      verdict: z.enum(['pass', 'fail', 'ungraded']).nullish(),
      next_review: IsoDate.nullish(),
    }),
  ),
  warnings: z.array(z.string()).optional().default([]),
});

export type RecordSessionResult = z.infer<typeof RecordSessionResult>;
