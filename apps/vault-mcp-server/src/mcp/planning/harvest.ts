import { z } from 'zod';
import { defineTool, type ToolDef } from '../tool-types.js';
import type { Vault } from '@ai-coach/vault-application';
import { json, fail } from '../shared/json.js';
import { executeFlag, WRITES } from '../shared/schemas.js';

export function harvestWorkstreamTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'harvest_workstream',
    description:
      "Turn a finished workstream into a named, self-explaining Intermediate Packet folder (ADR-KI-0062): <project>/Intermediate Packets/<name>/ with a front note <name>.md (description, source workstream link, reuse steps, timeline, how assets were made, table of contents, and embedded banners), tasks.md for reset checklists and lessons, posts.md for reusable texts, and prefixed file copies under banners/, photos/event/, photos/speakers/ or assets/. The workstream's status must be finished (legacy done is also accepted). Call without 'packet' to list candidates (notes, sections holding 3+ checkboxes, and files); interview the user before previewing; then pass 'packet' to preview the whole folder and execute: true to write. Copied files are prefixed with the workstream's name, ambiguous bare links in both the packet and source workstream are rewritten as path links, and executing sets the workstream's status to migrated. When the project is archived, the folder moves whole to 3.Resources/Intermediate Packets/<project>/<name>/.",
    annotations: WRITES,
    schema: {
      project: z.string().describe('The project folder name, e.g. Expo2026'),
      workstream: z.string().describe('The workstream name, e.g. Workshops'),
      packet: z
        .object({
          name: z
            .string()
            .min(1)
            .describe("Folder and front note name, e.g. 'Meetup'"),
          description: z
            .string()
            .min(1)
            .describe(
              "One paragraph on what this packet is for and when to reuse it, in the user's words",
            ),
          reuseSteps: z
            .array(z.string())
            .optional()
            .describe('Ordered step-by-step instructions for reusing it'),
          timeline: z
            .array(
              z.object({
                when: z
                  .string()
                  .min(1)
                  .describe("Relative timing, e.g. 'T-3 weeks' or 'Day of'"),
                what: z.string().min(1).describe('What happens at that point'),
              }),
            )
            .optional()
            .describe('Timeline relative to the event or deadline'),
          assets: z
            .array(
              z.object({
                name: z.string().min(1).describe("Asset kind, e.g. 'Banners'"),
                how: z
                  .string()
                  .min(1)
                  .describe('Tools, URLs, and when to use which'),
              }),
            )
            .optional()
            .describe('How each kind of asset was made'),
          tasks: z
            .object({
              from: z
                .array(z.string())
                .optional()
                .describe(
                  "Note paths or '<note path>#<section>' to copy into tasks.md (checklists reset)",
                ),
              lessons: z
                .array(z.string())
                .optional()
                .describe(
                  'Lessons from this run added as unticked items under Lessons for next time',
                ),
              text: z
                .string()
                .optional()
                .describe('Optional intro note for tasks.md'),
            })
            .optional(),
          posts: z
            .object({
              from: z
                .array(z.string())
                .optional()
                .describe(
                  "Note paths or '<note path>#<section>' to copy into posts.md",
                ),
              text: z
                .string()
                .optional()
                .describe('Optional intro note for posts.md'),
            })
            .optional(),
          files: z
            .object({
              banners: z
                .array(z.string())
                .optional()
                .describe('Workstream file paths copied to banners/'),
              eventPhotos: z
                .array(z.string())
                .optional()
                .describe('Workstream file paths copied to photos/event/'),
              speakerPhotos: z
                .array(z.string())
                .optional()
                .describe('Workstream file paths copied to photos/speakers/'),
              other: z
                .array(z.string())
                .optional()
                .describe('Other workstream file paths copied to assets/'),
            })
            .optional(),
        })
        .optional()
        .describe('Omit to list candidates'),
      execute: executeFlag('Write the packet folder (default: preview only)'),
    },
    handler: async (args) => {
      const r = await vault.harvestWorkstream(
        args.project,
        args.workstream,
        args.packet,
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
