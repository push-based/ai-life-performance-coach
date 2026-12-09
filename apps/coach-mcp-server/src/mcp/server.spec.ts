import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import {
  UnavailableError,
  type DecisionModel,
  type DecisionRankRequest,
  type DecisionRankReply,
  type Library,
  type NotesRepository,
} from '@ai-coach/application';
import { composeCoachMcp } from '../compose.js';
import { loadCoachMcpConfig } from '../config.js';
import { main } from '../main.js';
import { createCoachMcpServer } from './server.js';

function stubDecisionModel(
  endpoint: string,
  handler?: (request: DecisionRankRequest) => Promise<DecisionRankReply>,
): { model: DecisionModel; calls: DecisionRankRequest[] } {
  const calls: DecisionRankRequest[] = [];
  const model: DecisionModel = {
    provider: 'basal',
    endpoint,
    rank: async (request) => {
      calls.push(request);
      if (handler) return handler(request);
      return {
        model: 'basal-3.0',
        ranked: request.candidates.map((candidate, index) => ({
          id: candidate.id,
          score: Number((0.95 - index * 0.2).toFixed(2)),
          rationale: `Rationale for ${candidate.label}`,
        })),
      };
    },
  };
  return { model, calls };
}

function stubNotes(): { notes: NotesRepository; reads: number } {
  const state = { reads: 0 };
  const notes = {
    listNotes: async () => {
      state.reads += 1;
      return {
        notes: [
          {
            path: '1.Projects/Launch/Launch.md',
            title: 'Launch',
            bucket: 'projects' as const,
            container: 'Launch',
          },
          {
            path: '2.Areas/Health.md',
            title: 'Health',
            bucket: 'areas' as const,
            container: 'Health',
          },
        ],
        counts: {
          inbox: 0,
          projects: 1,
          areas: 1,
          resources: 0,
          archive: 0,
          other: 0,
        },
      };
    },
    dueForReview: async () => {
      state.reads += 1;
      return {
        due: [
          {
            path: '3.Resources/Concepts/Event loop.md',
            title: 'Event loop',
            coachId: 'c-1',
            mastery: 'learning',
            nextReview: '2026-12-07',
          },
        ],
        unsparred: [],
      };
    },
  } as unknown as NotesRepository;

  return {
    notes,
    get reads() {
      return state.reads;
    },
  };
}

function stubLibrary(): Library {
  return {
    readingProgress: async () => [
      {
        title: 'Designing Data-Intensive Applications',
        path: '3.Resources/0.Raw/ddia.md',
        stage: 'reading',
        chapters: [{ title: 'Replication', state: 'in_progress' }],
      },
    ],
  } as unknown as Library;
}

async function connectClient(
  endpoint: string,
  options: {
    withVault?: boolean;
    handler?: (request: DecisionRankRequest) => Promise<DecisionRankReply>;
  } = {},
) {
  const { model, calls } = stubDecisionModel(endpoint, options.handler);
  const notesStub = options.withVault ? stubNotes() : undefined;
  const library = options.withVault ? stubLibrary() : undefined;

  const config = loadCoachMcpConfig({
    cwd: '/tmp',
    home: '/tmp',
    env: { DECISION_HOST: endpoint },
    today: '2026-12-07',
  });
  const ctx = composeCoachMcp(config, {
    decisionModel: () => model,
    notes: notesStub?.notes,
    library,
  });

  const server = createCoachMcpServer({
    deciding: ctx.deciding,
    pkg: { name: 'ai-coach', version: '0.0.1' },
  });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);

  const client = new Client({ name: 'test-client', version: '0.0.1' });
  await client.connect(clientTransport);

  return {
    client,
    calls,
    vaultReads: () => notesStub?.reads ?? 0,
    close: async () => {
      await client.close();
      await server.close();
      await ctx.close();
    },
  };
}

describe('coach MCP server', () => {
  it('lists rank_decisions as a read-only MCP tool', async () => {
    const env = await connectClient('http://127.0.0.1:8000');
    try {
      const { tools } = await env.client.listTools();
      expect(tools.map((t) => t.name)).toEqual(['rank_decisions']);
      expect(tools[0].annotations?.readOnlyHint).toBe(true);
      expect(tools[0].annotations?.destructiveHint).toBe(false);
    } finally {
      await env.close();
    }
  });

  it('ranks string and object candidates with live vault context on loopback by default', async () => {
    const env = await connectClient('http://127.0.0.1:8000', {
      withVault: true,
    });
    try {
      const res = await env.client.callTool({
        name: 'rank_decisions',
        arguments: {
          candidates: [
            'Finish Launch checklist',
            {
              id: 'book-ddia',
              label: 'Read DDIA Replication chapter',
              details: 'Supports distributed systems mastery',
            },
          ],
          criteria: 'Highest leverage this week',
          language: 'English',
        },
      });

      expect(res.isError).toBeFalsy();
      const content = res.content as Array<{ type: string; text: string }>;
      const data = JSON.parse(content[0].text);

      expect(data).toEqual({
        provider: 'basal',
        model: 'basal-3.0',
        locality: 'loopback',
        usedVaultContext: true,
        criteria: 'Highest leverage this week',
        ranked: [
          {
            id: 'c1',
            label: 'Finish Launch checklist',
            rank: 1,
            score: 0.95,
            rationale: 'Rationale for Finish Launch checklist',
          },
          {
            id: 'book-ddia',
            label: 'Read DDIA Replication chapter',
            rank: 2,
            score: 0.75,
            rationale: 'Rationale for Read DDIA Replication chapter',
          },
        ],
      });
      expect(env.vaultReads()).toBeGreaterThan(0);
      expect(env.calls[0].vaultContext).toContain('Launch');
      expect(env.calls[0].vaultContext).toContain('Event loop');
      expect(env.calls[0].candidates[1].details).toBe(
        'Supports distributed systems mastery',
      );
    } finally {
      await env.close();
    }
  });

  it('omits vault context on loopback when include_vault_context is false', async () => {
    const env = await connectClient('http://127.0.0.1:8000', {
      withVault: true,
    });
    try {
      const res = await env.client.callTool({
        name: 'rank_decisions',
        arguments: {
          candidates: ['Option A', 'Option B'],
          include_vault_context: false,
        },
      });

      expect(res.isError).toBeFalsy();
      const content = res.content as Array<{ type: string; text: string }>;
      const data = JSON.parse(content[0].text);
      expect(data.usedVaultContext).toBe(false);
      expect(env.vaultReads()).toBe(0);
      expect(env.calls[0].vaultContext).toBeUndefined();
    } finally {
      await env.close();
    }
  });

  it('omits vault context on remote endpoints and refuses explicit vault-context opt-in', async () => {
    const env = await connectClient('https://basal.example.com', {
      withVault: true,
    });
    try {
      const allowed = await env.client.callTool({
        name: 'rank_decisions',
        arguments: {
          candidates: ['Option A', 'Option B'],
        },
      });
      expect(allowed.isError).toBeFalsy();
      const allowedContent = allowed.content as Array<{
        type: string;
        text: string;
      }>;
      const data = JSON.parse(allowedContent[0].text);
      expect(data.locality).toBe('remote');
      expect(data.usedVaultContext).toBe(false);
      expect(env.vaultReads()).toBe(0);
      expect(env.calls[0].vaultContext).toBeUndefined();

      const refused = await env.client.callTool({
        name: 'rank_decisions',
        arguments: {
          candidates: ['Option A', 'Option B'],
          include_vault_context: true,
        },
      });
      expect(refused.isError).toBe(true);
      const refusedContent = refused.content as Array<{
        type: string;
        text: string;
      }>;
      expect(refusedContent[0].text).toContain('remote');
      expect(env.vaultReads()).toBe(0);
    } finally {
      await env.close();
    }
  });

  it('returns calibrated probabilities without rationales when the decision model omits them', async () => {
    const env = await connectClient('http://127.0.0.1:8080', {
      handler: async () => ({
        model: 'basal-3.0-mini-GGUF',
        ranked: [
          { id: 'c1', score: 0.7012 },
          { id: 'c2', score: 0.2988 },
        ],
      }),
    });
    try {
      const res = await env.client.callTool({
        name: 'rank_decisions',
        arguments: {
          candidates: ['Esencjalista', 'Ego to Twój wróg'],
          criteria: 'Which book should I read next?',
          language: 'Polish',
        },
      });
      expect(res.isError).toBeFalsy();
      const content = res.content as Array<{ type: string; text: string }>;
      const data = JSON.parse(content[0].text);
      expect(data.ranked).toEqual([
        { id: 'c1', label: 'Esencjalista', rank: 1, score: 0.7012 },
        { id: 'c2', label: 'Ego to Twój wróg', rank: 2, score: 0.2988 },
      ]);
    } finally {
      await env.close();
    }
  });

  it('returns MCP tool error when the decision model is unavailable', async () => {
    const env = await connectClient('http://127.0.0.1:8000', {
      handler: async () => {
        throw new UnavailableError('basal', 'connection refused');
      },
    });
    try {
      const res = await env.client.callTool({
        name: 'rank_decisions',
        arguments: {
          candidates: ['Option A', 'Option B'],
        },
      });
      expect(res.isError).toBe(true);
      const content = res.content as Array<{ type: string; text: string }>;
      expect(content[0].text).toContain('connection refused');
    } finally {
      await env.close();
    }
  });

  it('handles --help and unknown CLI commands cleanly', async () => {
    expect(await main(['--help'])).toBe(0);
    expect(await main([])).toBe(0);
    expect(await main(['unknown'])).toBe(2);
  });
});
