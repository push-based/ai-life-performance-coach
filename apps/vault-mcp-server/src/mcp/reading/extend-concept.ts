import { z } from 'zod';
import { defineTool, type ToolDef } from '../tool-types.js';
import type { Vault } from '@ai-coach/vault-application';
import { EXECUTE, VERSIONS, WRITES, writeOutcome } from '../shared/schemas.js';

export function extendConceptTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'extend_concept',
    description:
      "Add another book's passages, more reading notes or more core assertions to an existing concept note (ADR-KI-0071), so one idea read in several books stays one note instead of a duplicate per book. Each passage is verified against the raw text exactly as create_concept verifies it, and the result lists each with found and problem. Never removes or rewrites what is there: appends to source_passages, from_notes and core_assertions and adds the quotes to the body. Refuses a passage the note already quotes, a note that is not a concept note, and going past 12 passages or 6 assertions; warns when added assertions change what past sessions were judged against. Refreshes climb: (Read may become done through the new chapter). Preview, then execute: true with the preview's versions.",
    annotations: WRITES,
    schema: {
      note: z.string().describe('An existing concept note, by path or title'),
      passages: z
        .array(
          z.object({
            note: z.string(),
            quote: z.string(),
            pages: z.string().optional(),
          }),
        )
        .optional(),
      from_notes: z
        .array(z.string())
        .optional()
        .describe('Reading notes this concept now also came from'),
      core_assertions: z
        .array(z.string())
        .optional()
        .describe("Assertions to add, in the learner's own words"),
      execute: EXECUTE,
      versions: VERSIONS,
    },
    handler: async (args) =>
      writeOutcome(
        'extend_concept',
        await vault.extendConcept(
          {
            note: args.note,
            passages: args.passages,
            from_notes: args.from_notes,
            core_assertions: args.core_assertions,
          },
          args.execute === true,
          args.versions,
        ),
      ),
  });
}
