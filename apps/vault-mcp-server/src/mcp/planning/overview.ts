import { z } from 'zod';
import { defineTool, type ToolDef } from '../tool-types.js';
import type { Vault } from '@ai-coach/vault-application';
import { json, fail } from '../shared/json.js';
import { READ_ONLY } from '../shared/schemas.js';

export function planningOverviewTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'planning_overview',
    description:
      "The planning structure of the vault (ADR-KI-0062, ADR-KI-0064, ADR-KI-0065): projects with status, deadline, definition of done and workstreams; areas; the existing plans; the habits with their rules; and the open tasks (a day plan's habit checks are not tasks and are never overdue). Each task carries its note and line (0-based in the note body; with the note, its address for update_task), block id, 🆔 id and ⛔ blockedBy, owner (project, workstream or area), size, schedule, priority, 🔁 recurrence and slips. Pass 'period' to also get the plan's goals, the tasks scheduled in it, the open tasks overdue before it, and the goals of the plan one level up to link as parents; with scope 'period' only those come back, which is what planning a day or week needs. For a day it also gives the habits due that day and the day plan's habit checks. 'project' and 'area' narrow the open, scheduled and overdue tasks alike.",
    annotations: READ_ONLY,
    schema: {
      period: z
        .string()
        .optional()
        .describe('A period: YYYY, YYYY-Qn, YYYY-MM, YYYY-Www or YYYY-MM-DD'),
      project: z.string().optional().describe('Only tasks of this project'),
      workstream: z
        .string()
        .optional()
        .describe('Only tasks of this workstream'),
      area: z.string().optional().describe('Only tasks of this area'),
      scope: z
        .enum(['all', 'period', 'tasks'])
        .optional()
        .describe(
          "'period' (needs 'period'): only the period, its goals, scheduled and overdue tasks and the parent goals, without the projects, areas, plans and every open task. 'tasks' (needs 'project', 'area' or 'workstream'): only matching projects/areas, openTasks (empty fields omitted), habits and warnings",
        ),
    },
    handler: async (args) => {
      const r = await vault.planningOverview(args);
      return 'error' in r ? fail(r.error) : json(r);
    },
  });
}
