import { z } from 'zod';
import { defineTool, type ToolDef } from '../tool-types.js';
import type { Vault } from '@ai-coach/vault-application';
import { json, fail } from '../shared/json.js';
import {
  DAY,
  EXECUTE,
  READ_ONLY,
  WRITES,
  writeOutcome,
} from '../shared/schemas.js';

export function readingProgressTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'reading_progress',
    description:
      "Where each converted book stands, read off the vault: its stage (unread, read, notes, distilling, distilled, concepts), each step on its own (read_on, the user's own notes linking the book, chapters complete and in progress, concept notes quoting it), and per chapter its state (untouched, in_progress, complete) with each page's deepest mark (none, bold, highlight) and whether it has a summary. The user bolds (**…**) and highlights (==…==) in Obsidian; a chapter summary completes a chapter.",
    annotations: READ_ONLY,
    schema: {
      book: z
        .string()
        .optional()
        .describe('Only this book: its text.md or work folder'),
      chapters: z
        .boolean()
        .optional()
        .describe('Include each chapter and its pages (default true)'),
    },
    handler: async (args) => {
      const want = args.book?.replace(/\/+$/, '');
      const books = (await vault.readingProgress()).filter(
        (b) => !want || b.index === want || b.index === `${want}/text.md`,
      );
      if (want && !books.length)
        return fail(`No converted book at ${args.book}`);
      return json(
        args.chapters === false
          ? books.map(({ chapters: _c, ...b }) => b)
          : books,
      );
    },
  });
}

export function markReadTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'mark_read',
    description:
      'Mark a converted book as read, the first stage of working through it: adds read_on to its index (text.md), the only edit. Refuses a book already marked. Previews by default.',
    annotations: WRITES,
    schema: {
      book: z.string().describe("The book's text.md or work folder"),
      date: DAY.optional().describe('When reading finished; defaults to today'),
      execute: EXECUTE,
    },
    handler: async (args) =>
      writeOutcome(
        'mark_read',
        await vault.markRead(args.book, args.date, args.execute === true),
      ),
  });
}

export function writeSummaryTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'write_summary',
    description:
      "Add or update the user's summary on a book's chapter, as a > [!summary] callout: before its first page for the chapter summary, which completes the chapter and refreshes climb: frontmatter on citing concept notes, or under ## Page N for an optional page summary. Write the user's own words, not the author's. Summaries are not matched as quotes. Previews by default.",
    annotations: WRITES,
    schema: {
      path: z.string().describe('Vault-relative path of the chapter note'),
      text: z.string().min(1).describe('The summary, markdown'),
      page: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe(
          'A page of the chapter, for a page summary; omit for the chapter summary',
        ),
      execute: EXECUTE,
    },
    handler: async (args) =>
      writeOutcome(
        'write_summary',
        await vault.writeSummary(
          args.path,
          args.text,
          args.page,
          args.execute === true,
        ),
      ),
  });
}

export function checkReadingIntegrityTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'check_reading_integrity',
    description:
      'Audit reading and distillation linkage across the vault: detects broken source_passages[].note references, broken from_notes[] references, reading-notes with broken chapter links, structure notes referencing missing or non-concept notes, and ungrouped book concepts.',
    annotations: READ_ONLY,
    schema: {},
    handler: async () => json(await vault.readingIntegrity()),
  });
}
