import { z } from 'zod';
import { defineTool, type ToolDef } from '../tool-types.js';
import type { Vault } from '@ai-coach/vault-application';
import {
  ADDRESS,
  DAY,
  EXECUTE,
  mapAddress,
  PREVIEW_LINES,
  PRIORITY,
  SIZE,
  TASK_FIELDS,
  VERSIONS,
  WRITES,
  WRITES_IDEMPOTENT,
  writeOutcome,
} from '../shared/schemas.js';

export function updateTaskTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'update_task',
    description: `Change existing tasks or goals where they stand (ADR-KI-0064): description, size, priority, scheduled date, state (done writes ✅ today, cancelled writes [-] and ❌ today, missed writes [-], #missed and ❌ today with an optional indented "- missed: <reason>" line, open clears them), a goal's parent goal one level up, 🆔 id, ⛔ blockedBy and 🔁 recurrence. Only the fields given change; the rest of the line, slip tags included, stays as it is. Address each task by its note and one of line, blockId or task; task matches open tasks only, unless include_closed: true, which also reaches a done, cancelled or missed task, e.g. to fix a name in a ticked task's text while its [x], ✅ date and every other signifier stay. Several updates go in one preview. ${PREVIEW_LINES} Refuses done, cancelled or missed on a repeating task: tick it in Obsidian so Tasks writes the next occurrence, or set recurrence: null with it to end the habit. Preview, show the user each before/after line, then execute: true with the preview's versions.`,
    annotations: WRITES_IDEMPOTENT,
    schema: {
      updates: z
        .array(
          z.object({
            note: z.string().describe('The note the task is written in'),
            ...ADDRESS,
            set: z
              .object({
                text: z
                  .string()
                  .min(1)
                  .optional()
                  .describe(
                    'The new description with its links; size, slip tags and parent link are kept',
                  ),
                size: SIZE.nullable().optional(),
                priority: PRIORITY.nullable().optional(),
                scheduled: DAY.nullable().optional(),
                state: z
                  .enum(['open', 'done', 'cancelled', 'missed'])
                  .optional(),
                reason: z
                  .string()
                  .nullable()
                  .optional()
                  .describe(
                    'Why a missed task was not completed; written as an indented "- missed: <reason>" line under it (null removes it)',
                  ),
                parent: z
                  .string()
                  .nullable()
                  .optional()
                  .describe(
                    "A goal's parent one level up: <period>#^<block id>",
                  ),
                id: z.string().nullable().optional(),
                blockedBy: z.array(z.string()).nullable().optional(),
                recurrence: z
                  .string()
                  .nullable()
                  .optional()
                  .describe(
                    "A Tasks rule such as 'every week on Monday'; null ends the habit",
                  ),
              })
              .describe('Only what changes; null removes a field'),
          }),
        )
        .min(1),
      execute: EXECUTE,
      versions: VERSIONS,
    },
    handler: async (args) =>
      writeOutcome(
        'update_task',
        await vault.updateTasks(
          args.updates.map(mapAddress),
          args.execute === true,
          args.versions,
        ),
      ),
  });
}

export function addHabitsTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'add_habits',
    description:
      "Define habits (ADR-KI-0065): routines such as getting up at 6:00, a walk or reading, done on given days and simply missed on a day they are not done. Each is written as a plain list item with its 🔁 rule under ## Habits in a project, workstream or area note. plan_period and plan_days then add that day's checks to each day plan's ## Habits section; an unticked check is a missed day that never slips, is never overdue and is never rolled over, and review_period counts each habit's ticked days and streak. Use add_tasks with a 🔁 recurrence instead for repeating work that must still get done when a day is missed, such as a cleaning cycle. Change or end a habit with edit_note on its line. Refuses a plan note, a rule it cannot read, and a habit the note already defines. Preview, show the user the lines, then execute: true with the preview's versions.",
    annotations: WRITES,
    schema: {
      note: z
        .string()
        .describe(
          'The workstream, area or project note, e.g. 1.Projects/The Promise to Sylwia/Workstreams/Morning routine.md',
        ),
      habits: z
        .array(
          z.object({
            text: z
              .string()
              .min(1)
              .describe(
                "What is done, e.g. 'Up at 6:00'; no links, size or signifiers",
              ),
            rule: z
              .string()
              .min(1)
              .describe(
                "every day, every weekday, every weekend, or every week on <days>, e.g. 'every week on Monday, Wednesday and Friday'",
              ),
          }),
        )
        .min(1),
      execute: EXECUTE,
      versions: VERSIONS,
    },
    handler: async (args) =>
      writeOutcome(
        'add_habits',
        await vault.addHabits(
          { note: args.note, habits: args.habits },
          args.execute === true,
          args.versions,
        ),
      ),
  });
}

export function addTasksTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'add_tasks',
    description: `Add tasks to an existing project, workstream, area or plan note (ADR-KI-0064), so a task lives in its owner's note rather than as an ad-hoc line in a plan. They go into a section by heading, as subtasks under an existing task, or at the end of the note. In a section they go after its own lines and before its first subheading, so under a ### heading with #### children they land above the children. A heading that names several sections is refused with their paths; give it as a path such as 'Robotics: Machinekind/Marketing'. A missing heading, or the missing last part of a path, is created at the end of the section above it (subsections included) or of the note, at level (2–6), or one level below its parent, or 2; e.g. heading 'Keynotes/AI keynote: Łukasz Jaźwa' adds a ### under ## Keynotes. Each can carry size, priority, scheduled date, 🔁 recurrence (repeating work that stays open until done; a habit that is simply missed on a day is add_habits'), 🆔 id, ⛔ blockedBy and links; signifiers are written after the text in the order Tasks reads them. In a plan the first link is the task's project, workstream or area. Refuses an id already used, a blockedBy no task has as its 🆔, and a note outside projects, areas and plans. ${PREVIEW_LINES} Preview, show the user the lines, then execute: true with the preview's versions.`,
    annotations: WRITES,
    schema: {
      note: z
        .string()
        .describe('The note, e.g. 1.Projects/DevFest2026/Workstreams/Talks.md'),
      heading: z
        .string()
        .optional()
        .describe(
          "The section to add to, or a path to it such as 'Robotics: Machinekind/Marketing'; without it and parent, the end of the note",
        ),
      level: z
        .number()
        .int()
        .min(2)
        .max(6)
        .optional()
        .describe(
          'With heading: the level of a heading that is created (default one below its parent, or 2)',
        ),
      parent: z
        .object(ADDRESS)
        .optional()
        .describe('An existing task to indent the new ones under'),
      tasks: z
        .array(
          z.object({
            text: z.string().min(1).describe('The description only'),
            size: SIZE.optional(),
            scheduled: DAY.optional(),
            links: z
              .array(z.string())
              .optional()
              .describe(
                'Notes linked after the text; in a plan the first is the owner',
              ),
            ...TASK_FIELDS,
          }),
        )
        .min(1),
      execute: EXECUTE,
      versions: VERSIONS,
    },
    handler: async (args) =>
      writeOutcome(
        'add_tasks',
        await vault.addTasks(
          {
            note: args.note,
            heading: args.heading,
            level: args.level,
            parent: args.parent && mapAddress(args.parent),
            tasks: args.tasks,
          },
          args.execute === true,
          args.versions,
        ),
      ),
  });
}
