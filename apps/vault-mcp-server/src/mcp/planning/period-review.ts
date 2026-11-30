import { z } from 'zod';
import { defineTool, type ToolDef } from '../tool-types.js';
import type { Vault } from '@ai-coach/vault-application';
import { json, fail } from '../shared/json.js';
import {
  DAY,
  EXECUTE,
  READ_ONLY,
  VERSIONS,
  WRITES,
  writeOutcome,
} from '../shared/schemas.js';

export function rollOverTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'roll_over',
    description:
      "Close a week, month or quarter (ADR-KI-0062): every open task scheduled in it is rescheduled to the next period's first day where it stands, raised to high priority (⏫) and tagged #slipped/<period>; every open goal of its plan is copied into the next period's plan with ⏫ and the slip tags, and the original stays open as the record. Slip tags accumulate. A repeating task (🔁) stays where it is: Tasks makes its next occurrence when ticked; a day's habit check never slips; so does an open task left in an archived project. Refuses a year (review its goals instead) and a day. Run it at the start of the new period; preview, show the user what slips, then execute: true with the preview's versions.",
    annotations: WRITES,
    schema: {
      period: z
        .string()
        .describe('The period being closed: YYYY-Www, YYYY-MM or YYYY-Qn'),
      execute: EXECUTE,
      versions: VERSIONS,
    },
    handler: async (args) =>
      writeOutcome(
        'roll_over',
        await vault.rollOver(args.period, args.execute === true, args.versions),
      ),
  });
}

export function reviewPeriodTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'review_period',
    description:
      "Review a year, quarter, month, week or day (ADR-KI-0062): effort as the size-weighted sum of tasks done in it (S 1, M 3, L 8, untagged 1) per project and workstream, per area and unlinked, with how many done tasks had no size; each goal of the period's plan as met, open, missed (open after the period ended or marked missed) or dropped, with the effort done for its owner and the goals that serve it down the chain; what slipped out of the period; open items that slipped twice or more; tasks marked missed in the period with their elaboration reasons; and each habit's due days, ticked days, missed days and current streak (habit checks are not effort). Archived projects still count. Talk the review through with the user; it reads only.",
    annotations: READ_ONLY,
    schema: {
      period: z
        .string()
        .describe('YYYY, YYYY-Qn, YYYY-MM, YYYY-Www or YYYY-MM-DD'),
      today: DAY.optional().describe(
        'The date to judge open goals against; defaults to today',
      ),
    },
    handler: async (args) => {
      const r = await vault.reviewPeriod(args.period, args.today);
      return 'error' in r ? fail(r.error) : json(r);
    },
  });
}
