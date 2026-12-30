import { z } from 'zod';
import { defineTool, type ToolDef } from '../tool-types.js';
import type { Vault } from '@askesis/vault-application';
import {
  EXECUTE,
  VERSIONS,
  WRITES,
  WRITES_IDEMPOTENT,
  writeOutcome,
} from '../shared/schemas.js';

export function setFrontmatterTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'set_frontmatter',
    description:
      "Set or remove frontmatter keys of a note under the PARA folders or Plans/ (ADR-KI-0064), changing only those keys' lines: a project's status, deadline or done_when, a workstream's status or kind, or an area's status. Project and area status must be todo, in-progress, blocked or done; workstream status must be draft, ready, in-progress, finished or migrated; workstream kind must be repeatable or milestone; deadline is YYYY-MM-DD; null removes a key. Setting an active workstream's status to finished also previews and executes moving it into 1.Projects/<Project>/Completed/ and rewriting links to it across the vault. Refuses keys the vault tools own (askesis_id, converted_from, raw_role, pages, climb, group, groups) and raw text. Preview, then execute: true with the preview's versions.",
    annotations: WRITES_IDEMPOTENT,
    schema: {
      note: z.string().describe('e.g. 1.Projects/AI-Askesis/AI-Coach.md'),
      set: z
        .record(
          z.string(),
          z.union([
            z.string(),
            z.number(),
            z.boolean(),
            z.array(z.string()),
            z.null(),
          ]),
        )
        .describe('Key → value; null removes the key'),
      execute: EXECUTE,
      versions: VERSIONS,
    },
    handler: async (args) =>
      writeOutcome(
        'set_frontmatter',
        await vault.setFrontmatter(
          args.note,
          args.set,
          args.execute === true,
          args.versions,
        ),
      ),
  });
}

export function editNoteTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'edit_note',
    description:
      "Edit the body of a note under the PARA folders or Plans/ (ADR-KI-0064): exact replacements, each 'old' occurring exactly once in the body, or one section by heading replaced or appended to (a missing section is added at the end). For prose and tables, such as a column in an agenda table, a workstream's description, a plan's Review or a day's Log, and a habit's definition line. Refuses an edit that adds, removes or changes a task line (a checkbox): tasks go through update_task (include_closed: true for a ticked or cancelled one) and add_tasks, which keep their Tasks signifiers intact; frontmatter goes through set_frontmatter. Also refuses raw text, Askesis/ and anything outside the vault's folders. Preview, show the user the before/after, then execute: true with the preview's versions.",
    annotations: WRITES,
    schema: {
      note: z.string(),
      edits: z
        .array(z.object({ old: z.string().min(1), new: z.string() }))
        .optional()
        .describe('Applied in order'),
      heading: z
        .string()
        .optional()
        .describe("The section's heading text, for a section edit"),
      content: z
        .string()
        .optional()
        .describe("The section's new content, or what to append"),
      mode: z.enum(['replace', 'append']).optional(),
      execute: EXECUTE,
      versions: VERSIONS,
    },
    handler: async (args) =>
      writeOutcome(
        'edit_note',
        await vault.editNote(
          {
            note: args.note,
            edits: args.edits,
            heading: args.heading,
            content: args.content,
            mode: args.mode,
          },
          args.execute === true,
          args.versions,
        ),
      ),
  });
}

export function createWorkstreamTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'create_workstream',
    description:
      "Start a workstream in an active project (ADR-KI-0064): writes 1.Projects/<Project>/Workstreams/<Name>.md, or <Name>/tasks.md with folder: true for one that will hold several notes or files (DEC-AIC-0076), with its status (default draft), an optional description and an optional area linked in its frontmatter, and lists it under the project note's ## Workstreams. Preview, then execute: true with the preview's versions.",
    annotations: WRITES,
    schema: {
      project: z.string().describe('The project folder name, e.g. DevFest2026'),
      name: z.string().min(1).describe('e.g. Talks'),
      folder: z.boolean().optional(),
      status: z
        .enum(['draft', 'ready', 'in-progress', 'finished', 'migrated'])
        .optional(),
      description: z.string().optional(),
      area: z.string().optional().describe('An area name, e.g. Health'),
      execute: EXECUTE,
      versions: VERSIONS,
    },
    handler: async (args) => {
      const { execute, versions, ...input } = args;
      return writeOutcome(
        'create_workstream',
        await vault.createWorkstream(input, execute === true, versions),
      );
    },
  });
}
