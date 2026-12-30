import { z } from 'zod';
import type { Vault } from '@askesis/vault-application';
import {
  DEFAULT_PRESENTATION_FOLDER,
  EXPRESSION_STATUSES,
  SLIDE_STATUSES,
} from '@askesis/vault-domain';
import { defineTool, type ToolDef } from '../tool-types.js';
import { fail, json } from '../shared/json.js';
import {
  executeFlag,
  READ_ONLY,
  VERSIONS,
  WRITES,
  writeOutcome,
} from '../shared/schemas.js';

const SLIDE_SKELETON = z.object({
  title: z.string().min(1).describe('Slide title'),
  order: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe('Numeric slide order (defaults to 1-based index)'),
  phase: z.string().min(1).optional().describe('Optional talk phase'),
  slide_type: z
    .string()
    .min(1)
    .optional()
    .describe('Optional slide type tag (e.g. TITLE, PHASE, STATEMENT, END)'),
  personal_note: z
    .string()
    .optional()
    .describe('Optional initial user-authored ## Personal Note'),
  from_concepts: z
    .array(z.string().min(1))
    .optional()
    .describe('Vault-relative paths of linked concept notes'),
  from_notes: z
    .array(z.string().min(1))
    .optional()
    .describe('Vault-relative paths of linked vault notes'),
});

export function listPresentationsTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'list_presentations',
    description:
      'List presentation expressions (type: expression, expression_kind: presentation) with slide counts (idea, prompted, ready), aggregated source concepts and raw notes, and ordered slide metadata.',
    annotations: READ_ONLY,
    schema: {},
    handler: async () => json(await vault.listPresentations()),
  });
}

export function createPresentationTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'create_presentation',
    description: `Create a presentation folder (<folder>/<title>/index.md with type: expression, expression_kind: presentation) and optional initial slide skeletons (status: idea). Defaults to ${DEFAULT_PRESENTATION_FOLDER}. Validates from_concepts, from_notes, path boundaries, and collisions. Previews by default; pass execute: true to write.`,
    annotations: WRITES,
    schema: {
      title: z
        .string()
        .min(1)
        .describe('Presentation title; becomes the presentation folder name'),
      folder: z
        .string()
        .optional()
        .describe(
          `Vault-relative parent folder (default ${DEFAULT_PRESENTATION_FOLDER})`,
        ),
      status: z
        .enum(EXPRESSION_STATUSES)
        .optional()
        .describe(
          'Presentation lifecycle status: draft (default) or published',
        ),
      from_concepts: z
        .array(z.string().min(1))
        .optional()
        .describe('Vault-relative paths of concept notes linked on the index'),
      from_notes: z
        .array(z.string().min(1))
        .optional()
        .describe('Vault-relative paths of vault notes linked on the index'),
      url: z.string().optional().describe('Optional published URL'),
      repo_path: z
        .string()
        .optional()
        .describe('Optional external slide repository path'),
      published_on: z
        .string()
        .optional()
        .describe('Optional publication date in YYYY-MM-DD format'),
      body: z
        .string()
        .optional()
        .describe('Optional thesis/outline body for index.md'),
      slides: z
        .array(SLIDE_SKELETON)
        .optional()
        .describe('Optional initial slide skeletons created with status: idea'),
      execute: executeFlag('Write presentation files (default: preview only)'),
    },
    handler: async (args) => {
      const { execute, ...rest } = args;
      return writeOutcome(
        'create_presentation',
        await vault.createPresentation(rest, execute === true),
      );
    },
  });
}

export function upsertSlideTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'upsert_slide',
    description:
      'Create or update a presentation slide note (type: slide). Preserves existing sections when omitted. Domain-enforced FR-002 gate rejects setting status to prompted/ready or writing a ## Slide Prompt while ## Personal Note is empty. Previews by default and returns versions; pass execute: true with versions to write.',
    annotations: WRITES,
    schema: {
      presentation: z
        .string()
        .min(1)
        .describe(
          'Presentation index path, folder path, or title/slug to target',
        ),
      path: z
        .string()
        .min(1)
        .optional()
        .describe('Optional explicit vault-relative path for the slide note'),
      title: z
        .string()
        .min(1)
        .optional()
        .describe('Slide title (required when creating a new slide)'),
      order: z.number().int().min(0).optional().describe('Numeric slide order'),
      phase: z.string().optional().describe('Talk phase name'),
      status: z
        .enum(SLIDE_STATUSES)
        .optional()
        .describe('Slide status: idea, prompted, or ready'),
      slide_type: z
        .string()
        .optional()
        .describe(
          'Optional slide type tag (e.g. TITLE, PHASE, STATEMENT, END)',
        ),
      from_concepts: z
        .array(z.string().min(1))
        .optional()
        .describe('Vault-relative paths of concept notes linked to this slide'),
      from_notes: z
        .array(z.string().min(1))
        .optional()
        .describe('Vault-relative paths of vault notes linked to this slide'),
      personal_note: z
        .string()
        .optional()
        .describe('User-authored ## Personal Note content'),
      speaker_notes: z
        .string()
        .optional()
        .describe('## Speaker Notes content (narration, timing, cue beats)'),
      slide_prompt: z
        .string()
        .optional()
        .describe(
          '## Slide Prompt content (requires non-empty ## Personal Note)',
        ),
      execute: executeFlag('Write the slide note (default: preview only)'),
      versions: VERSIONS,
    },
    handler: async (args) => {
      const { execute, versions, ...rest } = args;
      return writeOutcome(
        'upsert_slide',
        await vault.upsertSlide(rest, execute === true, versions),
      );
    },
  });
}

export function exportPresentationSlidesTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'export_presentation_slides',
    description:
      'Export a presentation and its ordered slides (personal notes, speaker notes, slide prompts, linked concepts, and compiled bundleMarkdown) offline.',
    annotations: READ_ONLY,
    schema: {
      presentation: z
        .string()
        .min(1)
        .describe('Presentation index path, folder path, or title/slug'),
    },
    handler: async ({ presentation }) => {
      const result = await vault.exportPresentationSlides(presentation);
      return 'error' in result ? fail(result.error) : json(result);
    },
  });
}
