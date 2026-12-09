import { z } from 'zod';
import { ApplicationError, type Deciding } from '@ai-coach/application';
import { DomainError, type DecisionCandidate } from '@ai-coach/domain';
import { defineTool, type ToolDef, type ToolResult } from '../tool-types.js';

const CandidateInput = z.union([
  z.string().min(1),
  z.object({
    id: z.string().min(1).optional(),
    label: z.string().min(1),
    details: z.string().min(1).optional(),
  }),
]);

type CandidateInput = z.infer<typeof CandidateInput>;

function toDecisionCandidates(
  raw: readonly CandidateInput[],
): DecisionCandidate[] {
  return raw.map((item, index) => {
    if (typeof item === 'string') {
      return { id: `c${index + 1}`, label: item };
    }
    return {
      id: item.id ?? `c${index + 1}`,
      label: item.label,
      ...(item.details ? { details: item.details } : {}),
    };
  });
}

function errorResult(message: string): ToolResult {
  return {
    isError: true,
    content: [{ type: 'text', text: message }],
  };
}

export function createRankDecisionsTool(deciding: Deciding): ToolDef {
  return defineTool({
    name: 'rank_decisions',
    description:
      'Rank a generic list of candidate options (books, tasks, plans, learning topics, or any decision options) using the configured decision model (Basal). Returns a structured JSON ranking with rank, calibrated probability/score, and optional rationale per candidate. On loopback endpoints, live vault context is included by default unless include_vault_context is false; on remote endpoints, vault context is strictly omitted and requesting it is refused.',
    annotations: {
      title: 'Rank decision candidates',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    schema: {
      candidates: z
        .array(CandidateInput)
        .min(2)
        .describe(
          'At least two candidate options to rank: either plain strings or { id?, label, details? } objects.',
        ),
      criteria: z
        .string()
        .min(1)
        .optional()
        .describe('Optional decision goal or ranking criteria.'),
      include_vault_context: z
        .boolean()
        .optional()
        .describe(
          'Include live vault context when targeting a loopback endpoint (default: true on loopback, strictly forbidden on remote endpoints).',
        ),
      language: z
        .string()
        .min(1)
        .optional()
        .describe(
          'Optional prompt language (e.g. English, Polish, en, pl). Defaults to coach config language.',
        ),
    },
    handler: async (args) => {
      try {
        const result = await deciding.rank({
          candidates: toDecisionCandidates(args.candidates),
          criteria: args.criteria,
          includeVaultContext: args.include_vault_context,
          language: args.language,
        });
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (err) {
        if (err instanceof DomainError || err instanceof ApplicationError) {
          return errorResult(err.message);
        }
        throw err;
      }
    },
  });
}
