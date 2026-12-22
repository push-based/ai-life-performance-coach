import { z } from 'zod';
import { normalizeVersions } from '@ai-coach/vault-application';
import type { ToolResult } from '../tool-types.js';
import { fail, json } from './json.js';

export const READ_ONLY = {
  readOnlyHint: true,
  idempotentHint: true,
} as const;

export const WRITES = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
} as const;

export const WRITES_IDEMPOTENT = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
} as const;

export const DAY = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD');

export const SIZE = z.enum(['S', 'M', 'L']);

export const SIZE_DESCRIBED = SIZE.optional().describe(
  'Size: S weighs 1, M 3, L 8; none counts as S',
);

export const PRIORITY = z.enum(['highest', 'high', 'medium', 'low', 'lowest']);

export const LINK = z
  .string()
  .min(1)
  .describe(
    'The project, workstream or area it counts for: a name such as Expo2026, Marketing or Health, or a note path',
  );

export const MORE_LINKS = z
  .array(z.string())
  .optional()
  .describe(
    "Links in order; the first is the owner when 'link' is not given, the rest any note, e.g. an area beside a workstream",
  );

export const TASK_FIELDS = {
  priority: PRIORITY.optional().describe('Written as 🔺 ⏫ 🔼 🔽 ⏬'),
  recurrence: z
    .string()
    .optional()
    .describe(
      "A Tasks rule written after 🔁, e.g. 'every week on Monday' or 'every day when done', for repeating work that stays open until done; a habit is add_habits'",
    ),
  id: z
    .string()
    .optional()
    .describe(
      "A 🆔 unique among the vault's planned tasks, for other tasks to wait on",
    ),
  blockedBy: z
    .array(z.string())
    .optional()
    .describe('🆔s of tasks this one waits on, written as ⛔'),
};

export const EXECUTE = z
  .boolean()
  .optional()
  .describe('Write it (default: preview only)');

export const executeFlag = (description: string) =>
  z.boolean().optional().describe(description);

const VERSION_ENTRY = z.object({
  path: z.string().min(1),
  version: z.string().min(1),
});

export const VERSIONS = z
  .union([z.record(z.string(), z.string()), z.array(VERSION_ENTRY)])
  .transform((v) => normalizeVersions(v))
  .optional()
  .describe(
    "The 'versions' the preview returned (as a { [path]: version } map or [{ path, version }] list); with execute: true a note that changed since is refused. Always pass them back",
  );

export const AD_HOC = z
  .array(
    z.object({
      text: z
        .string()
        .min(1)
        .describe(
          'The description only; priority, dates and the rest go in their own fields',
        ),
      link: LINK.optional(),
      links: MORE_LINKS,
      size: SIZE_DESCRIBED,
      date: DAY.optional().describe('Schedule it on this day of the period'),
      ...TASK_FIELDS,
    }),
  )
  .optional()
  .describe('Tasks that belong to no workstream note; they live in the plan');

export const SCHEDULE = z
  .array(
    z.object({
      note: z.string().describe('The note the task is written in'),
      task: z
        .string()
        .min(1)
        .describe(
          "The task's description, or a part of it that matches one open task",
        ),
      date: DAY.optional().describe(
        "The day; defaults to the period's first day",
      ),
    }),
  )
  .optional()
  .describe('Existing open tasks to schedule into the period');

export const ADDRESS = {
  line: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe(
      "The task's line as planning_overview reports it (0-based in the note body); executing needs the preview's versions",
    ),
  blockId: z.string().optional().describe("The task's ^block id or its 🆔"),
  task: z
    .string()
    .min(1)
    .optional()
    .describe('Part of the description that matches exactly one open task'),
  include_closed: z
    .boolean()
    .optional()
    .describe(
      "With task: match done and cancelled tasks too, still exactly one; to fix a ticked task's text",
    ),
};

export const PREVIEW_LINES =
  'Each previewed edit gives line (0-based in the note body, the same numbering planning_overview reports and line accepts; absent in frontmatter), fileLine (1-based in the file, for showing the user, never to pass back), and under (the heading above it) and above (the line above it) for context.';

export const mapAddress = <T extends { include_closed?: boolean }>({
  include_closed,
  ...a
}: T) => ({
  ...a,
  ...(include_closed !== undefined ? { includeClosed: include_closed } : {}),
});

export const refused = (tool: string, r: { errors: string[] }): ToolResult =>
  fail(`${tool} refused:\n- ${r.errors.join('\n- ')}`);

export const writeOutcome = <T extends { errors: string[] }>(
  tool: string,
  r: T,
): ToolResult => (r.errors.length ? refused(tool, r) : json(r));
