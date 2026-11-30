import { z } from 'zod';
import { defineTool, type ToolDef } from '../tool-types.js';
import type { Vault } from '@ai-coach/vault-application';
import {
  AD_HOC,
  DAY,
  EXECUTE,
  LINK,
  MORE_LINKS,
  SCHEDULE,
  SIZE_DESCRIBED,
  VERSIONS,
  WRITES,
  writeOutcome,
} from '../shared/schemas.js';

export function planPeriodTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'plan_period',
    description:
      "Write a year, quarter, month, week or day plan in Plans/ (ADR-KI-0062). Creates the plan from its template in Plans/Templates/ when missing; for a day it adds a check to the plan's ## Habits section for each habit due that day that it does not hold yet (ADR-KI-0065); it adds goals (year to week; each links a project, workstream or area and, below the year, the goal it serves one level up, and gets a block id for its own children) and ad-hoc tasks, and schedules existing open tasks into the period by adding ⏳ <date> to their line where they stand. Ad-hoc tasks can carry priority, a 🔁 recurrence, a 🆔 id and ⛔ blockedBy, and goals and tasks can link further notes after their owner. Work the plan out with the user first (planning_overview shows what there is); then preview, show the user the plan and the task edits, and re-run with execute: true and the preview's versions. Refuses a link that is not a project, workstream or area, a parent that is not a goal one level up, and a date outside the period.",
    annotations: WRITES,
    schema: {
      period: z
        .string()
        .describe('YYYY, YYYY-Qn, YYYY-MM, YYYY-Www or YYYY-MM-DD'),
      goals: z
        .array(
          z.object({
            text: z
              .string()
              .min(1)
              .describe("The outcome, e.g. 'All workshop posters out'"),
            link: LINK.optional(),
            links: MORE_LINKS,
            size: SIZE_DESCRIBED,
            parent: z
              .string()
              .optional()
              .describe(
                'The goal one level up it serves: <period>#^<block id>, e.g. 2026-Q4#^expo-delivered',
              ),
          }),
        )
        .optional(),
      ad_hoc: AD_HOC,
      schedule: SCHEDULE,
      execute: EXECUTE,
      versions: VERSIONS,
    },
    handler: async (args) =>
      writeOutcome(
        'plan_period',
        await vault.planPeriod(
          {
            period: args.period,
            goals: args.goals,
            adHoc: args.ad_hoc,
            schedule: args.schedule,
          },
          args.execute === true,
          args.versions,
        ),
      ),
  });
}

export function planDaysTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'plan_days',
    description:
      "Plan several days in one preview (ADR-KI-0064): for each day, its ad-hoc tasks and the open tasks to schedule on it, written as plan_period writes a day plan, missing day plans created from the template. Each day also gets its due habit checks, as plan_period adds them. Use it to lay out a week or to spread slipped tasks across days; preview, show the user every day, then execute: true with the preview's versions. Refuses everything if one day has an error.",
    annotations: WRITES,
    schema: {
      days: z
        .record(
          DAY,
          z.object({
            ad_hoc: AD_HOC,
            schedule: SCHEDULE.describe(
              'Existing open tasks to schedule on this day',
            ),
          }),
        )
        .describe('Day (YYYY-MM-DD) → its ad-hoc tasks and tasks to schedule'),
      execute: EXECUTE,
      versions: VERSIONS,
    },
    handler: async (args) => {
      const days = Object.fromEntries(
        Object.entries(args.days).map(([d, x]) => [
          d,
          {
            adHoc: x.ad_hoc,
            schedule: x.schedule?.map((s) => ({ ...s, date: s.date ?? d })),
          },
        ]),
      );
      return writeOutcome(
        'plan_days',
        await vault.planDays(days, args.execute === true, args.versions),
      );
    },
  });
}
