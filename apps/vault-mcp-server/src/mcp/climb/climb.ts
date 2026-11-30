import { z } from 'zod';
import { defineTool, type ToolDef } from '../tool-types.js';
import type { Vault } from '@ai-coach/vault-application';
import { json, fail } from '../shared/json.js';
import {
  EXECUTE,
  READ_ONLY,
  VERSIONS,
  WRITES,
  WRITES_IDEMPOTENT,
  writeOutcome,
} from '../shared/schemas.js';

export function climbTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'climb',
    description:
      'The climb of each concept note (ADR-KI-0068): seven learning steps, read, group, generate, elaborate, retrieve, space and teach, each with the date it was first done and its evidence (a reading-notes or structure note path, or a session id), worked out from the vault. Also the climb: summary the note holds, whether it matches the evidence (rebuild_climb fixes one that does not), the next step, steps skipped below a done one, the first passed spaced review, whether teach is unlocked and why not, every book the concept quotes with its group in each (groups) and the books whose structure note does not place it yet (ungroupedIn). Give note (path or title) for one concept.',
    annotations: READ_ONLY,
    schema: {
      note: z
        .string()
        .optional()
        .describe(
          'A concept note by path or title; omit for every concept note',
        ),
    },
    handler: async (args) => {
      const r = await vault.climb(args.note);
      return 'error' in r ? fail(r.error) : json(r);
    },
  });
}

export function rebuildClimbTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'rebuild_climb',
    description:
      "Set every concept note's climb: frontmatter summary to what the evidence gives (ADR-KI-0068), changing only that key. Use it when climb reports a summary that does not match, e.g. after a session file was removed or a note was edited by hand. Preview, then execute: true with the preview's versions.",
    annotations: WRITES_IDEMPOTENT,
    schema: { execute: EXECUTE, versions: VERSIONS },
    handler: async (args) =>
      writeOutcome(
        'rebuild_climb',
        await vault.rebuildClimb(args.execute === true, args.versions),
      ),
  });
}

export function addReadingNotesTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'add_reading_notes',
    description:
      "Write down what resonated while reading a chapter of a converted book (ADR-KI-0068, the Read step): each note, in the user's own words, is added dated under ## Page N (or ## Notes for the chapter as a whole) of 3.Resources/Reading notes/<book>/<chapter>.md, linking back to the page. A note sharing six or more words in a row with the text is kept as a quote and does not count for Read; the preview warns when a page's notes pass about 20% of its words. Write the user's words only, never a summary or suggested notes. Read is done for a chapter with one own-words note and an own-words chapter summary (write_summary); concept notes quoting the chapter get climb.read. Preview, then execute: true with the preview's versions.",
    annotations: WRITES,
    schema: {
      chapter: z.string().describe('A chapter note under 3.Resources/0.Raw'),
      page: z
        .number()
        .int()
        .positive()
        .optional()
        .describe('The ## Page N the notes were written on'),
      notes: z
        .array(z.string())
        .min(1)
        .describe("What resonated, in the user's own words; one note each"),
      execute: EXECUTE,
      versions: VERSIONS,
    },
    handler: async (args) =>
      writeOutcome(
        'add_reading_notes',
        await vault.addReadingNotes(
          { chapter: args.chapter, page: args.page, notes: args.notes },
          args.execute === true,
          args.versions,
        ),
      ),
  });
}

export function saveGuidelineTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'save_guideline',
    description:
      "Save a passed Teach session's lesson as a guideline note (ADR-KI-0068): the learner's own turns, in order, with the student's lines left out, under a folder in 1.Projects or 3.Resources the learner picks. The text comes from the session file, not from the caller. Refuses another kind of session, a failed one, and a note that exists. Previews by default.",
    annotations: WRITES,
    schema: {
      session_id: z.string(),
      note: z
        .string()
        .optional()
        .describe('The concept note taught, when the session covers several'),
      title: z.string(),
      folder: z
        .string()
        .describe('e.g. 1.Projects/Design System or 3.Resources/Guidelines'),
      execute: EXECUTE,
    },
    handler: async (args) =>
      writeOutcome(
        'save_guideline',
        await vault.saveGuideline(
          {
            session_id: args.session_id,
            note: args.note,
            title: args.title,
            folder: args.folder,
          },
          args.execute === true,
        ),
      ),
  });
}
