import { z } from 'zod';
import { defineTool, type ToolDef } from '../tool-types.js';
import type { Vault } from '@ai-coach/vault-application';
import { json, fail } from '../shared/json.js';
import { executeFlag, WRITES } from '../shared/schemas.js';

export function harvestWorkstreamTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'harvest_workstream',
    description:
      "Turn a finished workstream into Intermediate Packets (ADR-KI-0062): small reusable outputs another project can start from, such as a checklist, a template, a design or a message. The workstream's status must be finished (legacy done is also accepted). Call it without 'packets' to list candidates (its notes, sections holding 3+ checkboxes, and files); talk through with the user which are worth reusing and in what words; then pass the packets to preview them and execute: true to write. Each packet becomes a note in <project>/Intermediate Packets/ linking its project and workstream; checklists are reset to unticked without dates, files it reuses are copied beside it, and executing sets the workstream's status to migrated. When the project is archived, its packets move to 3.Resources/Intermediate Packets/<project>/.",
    annotations: WRITES,
    schema: {
      project: z.string().describe('The project folder name, e.g. Expo2026'),
      workstream: z.string().describe('The workstream name, e.g. Workshops'),
      packets: z
        .array(
          z.object({
            title: z
              .string()
              .min(1)
              .describe("e.g. 'Workshop speaker onboarding checklist'"),
            text: z
              .string()
              .optional()
              .describe("What it is and how to reuse it, in the user's words"),
            from: z
              .array(z.string())
              .optional()
              .describe(
                "A note path, '<note path>#<section>' for one section, or a file path to copy",
              ),
          }),
        )
        .optional()
        .describe('Omit to list candidates'),
      execute: executeFlag('Write the packets (default: preview only)'),
    },
    handler: async (args) => {
      const r = await vault.harvestWorkstream(
        args.project,
        args.workstream,
        args.packets,
        args.execute === true,
      );
      return r.errors.length
        ? fail(
            `harvest_workstream refused:\n- ${r.errors.join('\n- ')}${r.candidates.length ? `\ncandidates: ${JSON.stringify(r.candidates)}` : ''}`,
          )
        : json(r);
    },
  });
}
