import { z } from 'zod';

export const FilingAction = z.discriminatedUnion('op', [
  z.object({ op: z.literal('rename'), from: z.string(), to: z.string() }),
  z.object({ op: z.literal('create'), to: z.string() }),
  z.object({ op: z.literal('move'), from: z.string(), to: z.string() }),
  z.object({ op: z.literal('write'), to: z.string() }),
  z.object({ op: z.literal('remove_empty'), from: z.string() }),
]);

export type FilingAction = z.infer<typeof FilingAction>;

export const FilingResult = z.object({
  actions: z.array(FilingAction),
  collisions: z.array(z.string()),
  errors: z.array(z.string()),
  warnings: z.array(z.string()),
  suggestions: z
    .array(
      z.object({
        path: z.string(),
        to: z.string(),
        reasons: z.array(z.string()),
      }),
    )
    .optional(),
  executed: z.boolean(),
});

export type FilingResult = z.infer<typeof FilingResult>;
