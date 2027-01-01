import { z } from 'zod';
import type { Vault } from '@askesis/vault-application';
import {
  READING_FORMATS,
  READING_ITEM_STATUSES,
  READING_LIBRARY_FOLDER,
  READING_TRACKS,
} from '@askesis/vault-domain';
import { defineTool, type ToolDef } from '../tool-types.js';
import { json } from '../shared/json.js';
import {
  executeFlag,
  READ_ONLY,
  VERSIONS,
  WRITES,
  writeOutcome,
} from '../shared/schemas.js';

export function listReadingTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'list_reading',
    description: `List Reading Library items (type: reading under ${READING_LIBRARY_FOLDER}) with track (growth | fun), format (book | article | comic), status, categories, years, rating, page progress, distill_candidate status, and resolved raw_source, skills, areas, goals, concepts, and expressions.`,
    annotations: READ_ONLY,
    schema: {
      track: z
        .enum(READING_TRACKS)
        .optional()
        .describe('Filter by track: growth or fun'),
      format: z
        .enum(READING_FORMATS)
        .optional()
        .describe('Filter by format: book, article, or comic'),
      status: z
        .enum(READING_ITEM_STATUSES)
        .optional()
        .describe('Filter by status: planned, reading, read, paused, dropped'),
      year: z
        .number()
        .int()
        .min(1900)
        .max(2100)
        .optional()
        .describe('Filter by target_year or finished_year'),
      category: z
        .string()
        .min(1)
        .optional()
        .describe('Filter by category or genre (case-insensitive)'),
      distill_candidate: z
        .boolean()
        .optional()
        .describe('Filter by distillation candidate flag'),
    },
    handler: async (args) => json(await vault.listReading(args)),
  });
}

export function upsertReadingTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'upsert_reading',
    description: `Create or update a Reading Library note (type: reading) under ${READING_LIBRARY_FOLDER}/<Title>.md. Previews by default and returns versions; pass execute: true with versions to write.`,
    annotations: WRITES,
    schema: {
      title: z.string().min(1).describe('Book, article, or comic title'),
      author: z
        .string()
        .min(1)
        .nullable()
        .optional()
        .describe('Author or creator name'),
      track: z
        .enum(READING_TRACKS)
        .optional()
        .describe('Reading track: growth (default) or fun'),
      format: z
        .enum(READING_FORMATS)
        .optional()
        .describe('Reading format: book (default), article, or comic'),
      status: z
        .enum(READING_ITEM_STATUSES)
        .optional()
        .describe(
          'Shelf status: planned (default), reading, read, paused, or dropped',
        ),
      categories: z
        .array(z.string().min(1))
        .optional()
        .describe('Topic categories or genres'),
      genres: z
        .array(z.string().min(1))
        .optional()
        .describe('Optional genre tags merged with categories'),
      target_year: z
        .number()
        .int()
        .min(1900)
        .max(2100)
        .nullable()
        .optional()
        .describe('Target reading year (e.g. 2026)'),
      finished_year: z
        .number()
        .int()
        .min(1900)
        .max(2100)
        .nullable()
        .optional()
        .describe('Year finished (e.g. 2026)'),
      rating: z
        .number()
        .int()
        .min(1)
        .max(5)
        .nullable()
        .optional()
        .describe('Optional 1-5 rating'),
      current_page: z
        .number()
        .int()
        .min(0)
        .nullable()
        .optional()
        .describe('Current page number (for books and comics)'),
      total_pages: z
        .number()
        .int()
        .min(1)
        .nullable()
        .optional()
        .describe('Total page count (for books and comics)'),
      url: z
        .string()
        .min(1)
        .nullable()
        .optional()
        .describe('Optional article or reference URL'),
      estimated_minutes: z
        .number()
        .int()
        .min(1)
        .nullable()
        .optional()
        .describe('Optional estimated reading time in minutes (for articles)'),
      distill_candidate: z
        .boolean()
        .optional()
        .describe('Flag this item as a candidate for full distillation later'),
      raw_source: z
        .string()
        .min(1)
        .nullable()
        .optional()
        .describe(
          'Optional vault path to a raw source under 3.Resources/0.Raw/',
        ),
      skills: z
        .array(z.string().min(1))
        .optional()
        .describe('Optional skill note paths under 2.Areas/Learning/Skills/'),
      areas: z
        .array(z.string().min(1))
        .optional()
        .describe('Optional related PARA Area note paths'),
      goals: z
        .array(z.string().min(1))
        .optional()
        .describe('Optional related goal references'),
      body: z
        .string()
        .optional()
        .describe('Short takeaways or why-it-matters notes'),
      execute: executeFlag(
        'Write the reading item note (default: preview only)',
      ),
      versions: VERSIONS,
    },
    handler: async (args) => {
      const { execute, versions, ...rest } = args;
      return writeOutcome(
        'upsert_reading',
        await vault.upsertReading(rest, execute === true, versions),
      );
    },
  });
}
