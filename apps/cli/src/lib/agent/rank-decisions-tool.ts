import { BasalDecisionModel } from '@ai-coach/adapter-basal';
import { SystemClock } from '@ai-coach/adapter-local-state';
import {
  ApplicationError,
  Deciding,
  type AgentToolbox,
  type DecisionModel,
  type DueReport,
  type NoteListing,
  type NotesRepository,
  type NoteSummary,
  type RawToolResult,
  type ToolDefinition,
} from '@ai-coach/application';
import {
  DomainError,
  type DecisionCandidate,
  type ParaBucket,
} from '@ai-coach/domain';
import { z } from 'zod';
import { basalOptions, type CoachConfig } from '../config.js';

export interface LocalAgentTool {
  definition: ToolDefinition;
  call(args: Record<string, unknown>): Promise<RawToolResult>;
}

const CandidateInputSchema = z.union([
  z.string().min(1),
  z.object({
    id: z.string().min(1).optional(),
    label: z.string().min(1),
    details: z.string().min(1).optional(),
  }),
]);

const RankDecisionsArgsSchema = z.object({
  candidates: z.array(CandidateInputSchema).min(2),
  criteria: z.string().min(1).optional(),
  include_vault_context: z.boolean().optional(),
  language: z.string().min(1).optional(),
});

export const RANK_DECISIONS_TOOL_DEFINITION: ToolDefinition = {
  name: 'rank_decisions',
  description:
    'Rank a generic list of candidate options (books, tasks, plans, learning topics, or any decision options) using the configured decision model (Basal). Returns a structured JSON ranking with rank, calibrated probability/score, and optional rationale per candidate. On loopback endpoints, live vault context is included by default unless include_vault_context is false; on remote endpoints, vault context is strictly omitted and requesting it is refused.',
  readOnly: true,
  inputSchema: {
    type: 'object',
    properties: {
      candidates: {
        type: 'array',
        minItems: 2,
        description:
          'At least two candidate options to rank: either plain strings or { id?, label, details? } objects.',
        items: {
          oneOf: [
            { type: 'string', minLength: 1 },
            {
              type: 'object',
              properties: {
                id: { type: 'string', minLength: 1 },
                label: { type: 'string', minLength: 1 },
                details: { type: 'string', minLength: 1 },
              },
              required: ['label'],
            },
          ],
        },
      },
      criteria: {
        type: 'string',
        minLength: 1,
        description: 'Optional decision goal or ranking criteria.',
      },
      include_vault_context: {
        type: 'boolean',
        description:
          'Include live vault context when targeting a loopback endpoint (default: true on loopback, strictly forbidden on remote endpoints).',
      },
      language: {
        type: 'string',
        minLength: 1,
        description:
          'Optional prompt language (e.g. English, Polish, en, pl). Defaults to coach config language.',
      },
    },
    required: ['candidates'],
  },
};

function toDecisionCandidates(
  raw: readonly z.infer<typeof CandidateInputSchema>[],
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

function emptyCounts(): Record<ParaBucket | 'out_of_place', number> {
  return {
    inbox: 0,
    projects: 0,
    areas: 0,
    resources: 0,
    archive: 0,
    out_of_place: 0,
  };
}

function parseNoteListing(text: string): NoteListing {
  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    const rawNotes = Array.isArray(raw['notes']) ? raw['notes'] : [];
    const notes: NoteSummary[] = rawNotes
      .filter(
        (n): n is Record<string, unknown> =>
          Boolean(n) && typeof n === 'object' && !Array.isArray(n),
      )
      .map((n) => ({
        path: typeof n['path'] === 'string' ? n['path'] : '',
        title: typeof n['title'] === 'string' ? n['title'] : '',
        bucket: (typeof n['bucket'] === 'string'
          ? n['bucket']
          : null) as ParaBucket | null,
        container: typeof n['container'] === 'string' ? n['container'] : null,
        coachId: typeof n['coach_id'] === 'string' ? n['coach_id'] : null,
        mastery: 'unsparred',
        nextReview: null,
      }));
    return {
      counts: emptyCounts(),
      notes,
      invalidSessions: [],
    };
  } catch {
    return {
      counts: emptyCounts(),
      notes: [],
      invalidSessions: [],
    };
  }
}

function toolboxNotesRepository(toolbox: AgentToolbox): NotesRepository {
  return {
    async listNotes(): Promise<NoteListing> {
      const result = await toolbox.callTool('list_notes', {});
      if (result.isError) {
        return { counts: emptyCounts(), notes: [], invalidSessions: [] };
      }
      return parseNoteListing(result.text);
    },
    async dueForReview(today: string): Promise<DueReport> {
      return {
        today,
        due: [],
        unsparred: [],
        orphaned: [],
        invalidSessions: [],
      };
    },
    async readNote(): Promise<never> {
      throw new Error('readNote is not used for decision context');
    },
    async climb(): Promise<never> {
      throw new Error('climb is not used for decision context');
    },
    async rebuildClimb(): Promise<never> {
      throw new Error('rebuildClimb is not used for decision context');
    },
  };
}

export interface RankDecisionsToolOptions {
  config: CoachConfig;
  toolbox: AgentToolbox;
  today?: string;
  decisionModel?: DecisionModel;
}

export function createRankDecisionsTool(
  options: RankDecisionsToolOptions,
): LocalAgentTool {
  const model =
    options.decisionModel ??
    new BasalDecisionModel(basalOptions(options.config));
  const deciding = new Deciding({
    model,
    notes: toolboxNotesRepository(options.toolbox),
    clock: new SystemClock(options.today),
    language: options.config.sparring.language,
  });

  return {
    definition: RANK_DECISIONS_TOOL_DEFINITION,
    async call(args): Promise<RawToolResult> {
      const parsed = RankDecisionsArgsSchema.safeParse(args);
      if (!parsed.success) {
        return {
          isError: true,
          text: z.prettifyError(parsed.error),
        };
      }
      try {
        const result = await deciding.rank({
          candidates: toDecisionCandidates(parsed.data.candidates),
          criteria: parsed.data.criteria,
          includeVaultContext: parsed.data.include_vault_context,
          language: parsed.data.language,
        });
        return {
          isError: false,
          text: JSON.stringify(result, null, 2),
        };
      } catch (err) {
        if (err instanceof DomainError || err instanceof ApplicationError) {
          return {
            isError: true,
            text: err.message,
          };
        }
        throw err;
      }
    },
  };
}

export function withExtraTools(
  base: AgentToolbox,
  tools: readonly LocalAgentTool[],
): AgentToolbox {
  if (tools.length === 0) return base;
  const byName = new Map(tools.map((tool) => [tool.definition.name, tool]));
  return {
    async listTools(): Promise<ToolDefinition[]> {
      const baseTools = await base.listTools();
      const seen = new Set(baseTools.map((t) => t.name));
      const appended = tools
        .map((t) => t.definition)
        .filter((def) => !seen.has(def.name));
      return [...baseTools, ...appended];
    },
    async callTool(
      name: string,
      args: Record<string, unknown>,
    ): Promise<RawToolResult> {
      const extra = byName.get(name);
      if (extra) return extra.call(args);
      return base.callTool(name, args);
    },
    close(): Promise<void> {
      return base.close();
    },
  };
}
