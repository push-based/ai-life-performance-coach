import { z } from 'zod';
import type { Vault } from '@askesis/vault-application';
import {
  DEFAULT_EXPRESSION_FOLDER,
  EXPRESSION_KINDS,
  EXPRESSION_STATUSES,
} from '@askesis/vault-domain';
import { defineTool, type ToolDef } from '../tool-types.js';
import { json } from '../shared/json.js';
import {
  executeFlag,
  READ_ONLY,
  WRITES,
  writeOutcome,
} from '../shared/schemas.js';

export function listExpressionsTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'list_expressions',
    description:
      'List first-class expression notes (type: expression) in the vault with their kind, status, metadata, and resolved direct + transitive source Concepts and Raw notes. Filter by expression_kind, status, or source note path.',
    annotations: READ_ONLY,
    schema: {
      expression_kind: z
        .enum(EXPRESSION_KINDS)
        .optional()
        .describe('Only expressions of this kind'),
      status: z
        .enum(EXPRESSION_STATUSES)
        .optional()
        .describe('Only expressions with this status (draft or published)'),
      source: z
        .string()
        .min(1)
        .optional()
        .describe(
          'Only expressions whose direct or transitive source_concepts / source_raw_notes include this vault-relative path',
        ),
    },
    handler: async (args) => json(await vault.listExpressions(args)),
  });
}

export function createExpressionTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'create_expression',
    description: `Create a first-class expression note (type: expression) representing a published or drafted output (blog, linkedin, x, article, or presentation). Strictly validates expression_kind against the closed enum and rejects any unresolved from_concepts or from_notes path, any non-concept note in from_concepts, invalid published_on dates, path traversal, collisions, or self-links. Zero sources are allowed for standalone expressions with a non-blocking warning. Defaults to ${DEFAULT_EXPRESSION_FOLDER}/<title>.md and status "draft". Previews by default; pass execute: true to write.`,
    annotations: WRITES,
    schema: {
      title: z
        .string()
        .min(1)
        .describe("The expression's title; becomes the file name"),
      expression_kind: z
        .enum(EXPRESSION_KINDS)
        .describe('Closed expression kind enum'),
      status: z
        .enum(EXPRESSION_STATUSES)
        .optional()
        .describe('Lifecycle status: draft (default) or published'),
      from_concepts: z
        .array(z.string().min(1))
        .optional()
        .describe(
          'Vault-relative paths of existing concept notes this expression builds on',
        ),
      from_notes: z
        .array(z.string().min(1))
        .optional()
        .describe(
          'Vault-relative paths of existing vault notes (e.g. raw notes) this expression draws from',
        ),
      url: z
        .string()
        .optional()
        .describe('Optional published URL for this expression'),
      repo_path: z
        .string()
        .optional()
        .describe(
          'Optional repository path (e.g. docs/blog/YYYY-MM-DD-slug.md)',
        ),
      published_on: z
        .string()
        .optional()
        .describe('Optional publication date in YYYY-MM-DD format'),
      folder: z
        .string()
        .optional()
        .describe(
          `Vault-relative destination folder (default ${DEFAULT_EXPRESSION_FOLDER})`,
        ),
      body: z
        .string()
        .optional()
        .describe('Optional markdown body for the expression note'),
      execute: executeFlag('Write the expression note (default: preview only)'),
    },
    handler: async (args) => {
      const { execute, ...rest } = args;
      return writeOutcome(
        'create_expression',
        await vault.createExpression(rest, execute === true),
      );
    },
  });
}
