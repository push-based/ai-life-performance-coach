import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OllamaToolModel } from '@ai-coach/adapter-ollama';
import type {
  DecisionModel,
  DecisionRankRequest,
  PlanningToolbox,
  RawToolResult,
  ToolDefinition,
  ToolModel,
  ToolModelReply,
} from '@ai-coach/application';
import { run } from '../../cli.js';
import type { Terminal } from '../../terminal/index.js';

function fakeTerm(answers: (string | null)[]): {
  term: Terminal;
  out: string[];
} {
  let index = 0;
  const out: string[] = [];
  return {
    out,
    term: {
      print(text = '') {
        out.push(text);
      },
      async ask(prompt: string) {
        out.push(prompt);
        return index < answers.length ? answers[index++]! : null;
      },
    },
  };
}

const READ_TOOL: ToolDefinition = {
  name: 'planning_overview',
  description: 'Overview',
  inputSchema: { type: 'object', properties: {} },
  readOnly: true,
};

const WRITE_TOOL: ToolDefinition = {
  name: 'update_task',
  description: 'Update task',
  inputSchema: {
    type: 'object',
    properties: {
      updates: { type: 'array' },
      execute: { type: 'boolean' },
      versions: { type: 'object' },
    },
  },
  readOnly: false,
};

function scriptedModel(replies: ToolModelReply[]): ToolModel {
  let index = 0;
  return {
    async chat() {
      return replies[index++] ?? { content: '', toolCalls: [] };
    },
  };
}

function scriptedToolbox(
  handler: (
    name: string,
    args: Record<string, unknown>,
  ) => RawToolResult | Promise<RawToolResult>,
): {
  toolbox: PlanningToolbox;
  calls: { name: string; args: Record<string, unknown> }[];
  closed: () => boolean;
} {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  let isClosed = false;
  return {
    calls,
    closed: () => isClosed,
    toolbox: {
      async listTools() {
        return [READ_TOOL, WRITE_TOOL];
      },
      async callTool(name, args) {
        calls.push({ name, args });
        return handler(name, args);
      },
      async close() {
        isClosed = true;
      },
    },
  };
}

describe('coach plan', () => {
  it('US-01: runs a planning conversation against localhost Ollama only', async () => {
    const urls: string[] = [];
    const fakeFetch: typeof fetch = async (input) => {
      urls.push(String(input));
      return new Response(
        JSON.stringify({
          message: {
            role: 'assistant',
            content: 'You have two tasks planned for today.',
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };
    const { toolbox, closed } = scriptedToolbox(() => ({
      isError: false,
      text: '{}',
    }));
    const { term, out } = fakeTerm(["What's on today?", '/quit']);

    const code = await run(['plan'], {
      term,
      env: {
        OLLAMA_MODEL: 'qwen2.5:7b',
        OLLAMA_HOST: 'http://127.0.0.1:11434',
      },
      planningModel: (config) =>
        new OllamaToolModel({
          model: config.ollama.model!,
          host: config.ollama.host,
          fetch: fakeFetch,
        }),
      planningToolbox: async () => toolbox,
    });

    expect(code).toBe(0);
    expect(urls).toEqual(['http://127.0.0.1:11434/api/chat']);
    expect(out.join('\n')).toContain('You have two tasks planned for today.');
    expect(closed()).toBe(true);
  });

  it('US-02: refuses to start when Ollama host is not localhost', async () => {
    const { term, out } = fakeTerm([]);
    const toolboxSpy = vi.fn();

    const code = await run(['plan'], {
      term,
      env: {
        OLLAMA_MODEL: 'qwen2.5:7b',
        OLLAMA_HOST: 'https://remote-ollama.example.com',
      },
      planningToolbox: toolboxSpy,
    });

    expect(code).toBe(1);
    expect(out.join('\n')).toContain('loopback');
    expect(toolboxSpy).not.toHaveBeenCalled();
  });

  it('US-03: writes nothing when the user declines a proposed write', async () => {
    const { toolbox, calls } = scriptedToolbox(() => ({
      isError: false,
      text: JSON.stringify({
        executed: false,
        notice: 'PREVIEW ONLY',
        versions: { '1.Projects/Demo/Demo.md': 'v1' },
        errors: [],
        warnings: [],
        edits: [
          {
            note: '1.Projects/Demo/Demo.md',
            fileLine: 5,
            before: '- [ ] Draft report',
            after: '- [ ] Draft report ⏳ 2026-12-14',
          },
        ],
      }),
    }));
    const model = scriptedModel([
      {
        content: '',
        toolCalls: [
          {
            name: 'update_task',
            arguments: {
              updates: [{ note: '1.Projects/Demo/Demo.md', task: 'Draft' }],
              execute: true,
            },
          },
        ],
      },
      { content: 'Understood, leaving it unchanged.', toolCalls: [] },
    ]);
    const { term, out } = fakeTerm(['n', '/quit']);

    const code = await run(['plan', 'Move Draft report to tomorrow'], {
      term,
      env: { OLLAMA_MODEL: 'qwen2.5:7b' },
      planningModel: () => model,
      planningToolbox: async () => toolbox,
    });

    expect(code).toBe(0);
    expect(calls).toHaveLength(1);
    expect(calls[0].args['execute']).toBe(false);
    const rendered = out.join('\n');
    expect(rendered).toContain('Proposed write (update_task)');
    expect(rendered).toContain('Cancelled (update_task)');
    expect(rendered).toContain('No changes were written to the vault.');
  });

  it('US-04: executes with preview versions and reports server lines when user confirms', async () => {
    const { toolbox, calls } = scriptedToolbox((_name, args) => {
      const executed = args['execute'] === true;
      return {
        isError: false,
        text: JSON.stringify({
          executed,
          ...(executed ? {} : { notice: 'PREVIEW ONLY' }),
          versions: { '1.Projects/Demo/Demo.md': 'v-abc-999' },
          errors: [],
          warnings: [],
          edits: [
            {
              note: '1.Projects/Demo/Demo.md',
              fileLine: 5,
              before: '- [ ] Draft report',
              after: '- [ ] Draft report ⏳ 2026-12-14',
            },
          ],
        }),
      };
    });
    const model = scriptedModel([
      {
        content: '',
        toolCalls: [
          {
            name: 'update_task',
            arguments: {
              updates: [{ note: '1.Projects/Demo/Demo.md', task: 'Draft' }],
            },
          },
        ],
      },
      { content: 'All set.', toolCalls: [] },
    ]);
    const { term, out } = fakeTerm(['y', '/quit']);

    const code = await run(['plan', 'Move Draft report to tomorrow'], {
      term,
      env: { OLLAMA_MODEL: 'qwen2.5:7b' },
      planningModel: () => model,
      planningToolbox: async () => toolbox,
    });

    expect(code).toBe(0);
    expect(calls).toEqual([
      {
        name: 'update_task',
        args: {
          updates: [{ note: '1.Projects/Demo/Demo.md', task: 'Draft' }],
          execute: false,
        },
      },
      {
        name: 'update_task',
        args: {
          updates: [{ note: '1.Projects/Demo/Demo.md', task: 'Draft' }],
          execute: true,
          versions: { '1.Projects/Demo/Demo.md': 'v-abc-999' },
        },
      },
    ]);
    const rendered = out.join('\n');
    expect(rendered).toContain('Written (update_task)');
    expect(rendered).toContain('+ - [ ] Draft report ⏳ 2026-12-14');
    expect(rendered).not.toContain('No changes were written to the vault.');
  });

  it('US-05: shows that nothing was written when the model claims a write without calling one', async () => {
    const { toolbox, calls } = scriptedToolbox(() => ({
      isError: false,
      text: '{}',
    }));
    const model = scriptedModel([
      {
        content: 'Done! I rescheduled your task to 2026-12-14.',
        toolCalls: [],
      },
    ]);
    const { term, out } = fakeTerm(['/quit']);

    const code = await run(['plan', 'Move my task to tomorrow'], {
      term,
      env: { OLLAMA_MODEL: 'qwen2.5:7b' },
      planningModel: () => model,
      planningToolbox: async () => toolbox,
    });

    expect(code).toBe(0);
    expect(calls).toEqual([]);
    const rendered = out.join('\n');
    expect(rendered).toContain('No changes were written to the vault.');
  });

  it('preloads vault-planning/SKILL.md and serves skills/planning files via read_skill', async () => {
    const { toolbox, calls } = scriptedToolbox(() => ({
      isError: false,
      text: '{}',
    }));
    let systemPrompt = '';
    let loadedSkillContent = '';
    let refusedTraversal = '';
    let turn = 0;

    const model: ToolModel = {
      async chat(messages, tools) {
        if (turn === 0) {
          turn++;
          systemPrompt = messages[0]?.content ?? '';
          expect(tools.some((t) => t.name === 'read_skill')).toBe(true);
          return {
            content: '',
            toolCalls: [
              { name: 'read_skill', arguments: { skill: 'plan-day' } },
              {
                name: 'read_skill',
                arguments: { skill: 'vault-planning', file: '../secret.md' },
              },
            ],
          };
        }
        const toolReplies = messages.filter((m) => m.role === 'tool');
        loadedSkillContent = toolReplies[0]?.content ?? '';
        refusedTraversal = toolReplies[1]?.content ?? '';
        return { content: 'Ready to plan your day.', toolCalls: [] };
      },
    };
    const { term, out } = fakeTerm(['/quit']);

    const code = await run(['plan', 'Plan my day'], {
      term,
      env: { OLLAMA_MODEL: 'qwen2.5:7b' },
      planningModel: () => model,
      planningToolbox: async () => toolbox,
    });

    expect(code).toBe(0);
    expect(calls).toEqual([]);
    expect(systemPrompt).toContain('Core skill (vault-planning/SKILL.md):');
    expect(systemPrompt).toContain('- plan-day:');
    expect(systemPrompt).toContain('- plan-week:');
    expect(loadedSkillContent).toContain('plan-day');
    expect(refusedTraversal).toContain('Skill file not found');
    expect(out.join('\n')).toContain('Loading skill (plan-day)...');
  });

  it('US-06: opens a private vault with the planning profile via vault-mcp-server', async () => {
    const serverBin = fileURLToPath(
      new URL('../../../../../vault-mcp-server/dist/main.js', import.meta.url),
    );
    if (!existsSync(serverBin)) return;

    const vaultDir = await mkdtemp(join(tmpdir(), 'ai-coach-private-plan-'));
    try {
      await writeFile(
        join(vaultDir, '.ai-coach.json'),
        JSON.stringify({ privacy: 'private' }),
      );
      const projectNote = join(vaultDir, '1.Projects', 'Demo', 'Demo.md');
      await mkdir(dirname(projectNote), { recursive: true });
      await writeFile(projectNote, '# Demo\n\n- [ ] Private task\n');

      const seenToolNames: string[] = [];
      const model: ToolModel = {
        async chat(_messages, tools) {
          seenToolNames.push(...tools.map((t) => t.name));
          return { content: 'Private vault opened.', toolCalls: [] };
        },
      };
      const { term, out } = fakeTerm(['/quit']);

      const code = await run(['plan', 'Hello'], {
        term,
        env: {
          OLLAMA_MODEL: 'qwen2.5:7b',
          DOCS_MCP_BIN: serverBin,
          DOCS_MCP_VAULT: vaultDir,
        },
        planningModel: () => model,
      });

      expect(code).toBe(0);
      expect(out.join('\n')).toContain('Private vault opened.');
      expect(seenToolNames).toContain('planning_overview');
      expect(seenToolNames).toContain('update_task');
      expect(seenToolNames).toContain('rank_decisions');
      expect(seenToolNames).not.toContain('record_session');
      expect(seenToolNames).not.toContain('archive_project');
    } finally {
      await rm(vaultDir, { recursive: true, force: true });
    }
  });

  it('US-01: loads decide-rank and invokes rank_decisions in-process with loopback vault context', async () => {
    const rankRequests: DecisionRankRequest[] = [];
    const decisionModel: DecisionModel = {
      provider: 'basal',
      endpoint: 'http://127.0.0.1:8080',
      async rank(req) {
        rankRequests.push(req);
        return {
          model: 'basal-3.0.3',
          ranked: req.candidates.map((c, idx) => ({
            id: c.id,
            label: c.label,
            rank: idx + 1,
            score: idx === 0 ? 0.82 : 0.18,
          })),
        };
      },
    };

    const seenToolMessages: string[] = [];
    const replies: ToolModelReply[] = [
      {
        content: '',
        toolCalls: [
          { name: 'read_skill', arguments: { skill: 'decide-rank' } },
        ],
      },
      {
        content: '',
        toolCalls: [
          {
            name: 'rank_decisions',
            arguments: {
              candidates: ['Ship auth refactor', 'Write meetup slides'],
              criteria: 'highest leverage this week',
            },
          },
        ],
      },
      {
        content: '1. Ship auth refactor (0.82)\n2. Write meetup slides (0.18)',
        toolCalls: [],
      },
    ];
    let step = 0;
    const model: ToolModel = {
      async chat(messages) {
        for (const msg of messages) {
          if (msg.role === 'tool' && !seenToolMessages.includes(msg.content)) {
            seenToolMessages.push(msg.content);
          }
        }
        return replies[step++] ?? { content: '', toolCalls: [] };
      },
    };

    const { toolbox, calls } = scriptedToolbox((name) => {
      if (name === 'list_notes') {
        return {
          isError: false,
          text: JSON.stringify({
            notes: [
              {
                path: '1.Projects/Meetups 2027/Meetups 2027.md',
                title: 'Meetups 2027',
                bucket: 'projects',
                container: 'Meetups 2027',
              },
            ],
          }),
        };
      }
      return { isError: false, text: '{}' };
    });
    const { term, out } = fakeTerm(['/quit']);

    const code = await run(['plan', 'Prioritize', 'these', 'tasks'], {
      term,
      env: { OLLAMA_MODEL: 'qwen2.5:7b' },
      planningModel: () => model,
      planningToolbox: async () => toolbox,
      decisionModel: () => decisionModel,
    });

    expect(code).toBe(0);
    expect(calls.some((c) => c.name === 'list_notes')).toBe(true);
    expect(rankRequests).toHaveLength(1);
    expect(rankRequests[0]?.vaultContext).toContain('Meetups 2027');
    expect(seenToolMessages[0]).toContain('Rank decisions with Basal');
    expect(seenToolMessages[1]).toContain('"usedVaultContext": true');
    expect(out.join('\n')).toContain('Ship auth refactor');
  });

  it('US-02: strictly omits vault context and refuses include_vault_context: true on remote decision hosts', async () => {
    const rankRequests: DecisionRankRequest[] = [];
    const decisionModel: DecisionModel = {
      provider: 'basal',
      endpoint: 'https://basal.fabryka.example',
      async rank(req) {
        rankRequests.push(req);
        return {
          model: 'basal-3.0.3',
          ranked: req.candidates.map((c, idx) => ({
            id: c.id,
            label: c.label,
            rank: idx + 1,
            score: idx === 0 ? 0.75 : 0.25,
          })),
        };
      },
    };

    const toolReplies: string[] = [];
    const replies: ToolModelReply[] = [
      {
        content: '',
        toolCalls: [
          {
            name: 'rank_decisions',
            arguments: {
              candidates: ['Task A', 'Task B'],
              criteria: 'impact',
            },
          },
        ],
      },
      {
        content: '',
        toolCalls: [
          {
            name: 'rank_decisions',
            arguments: {
              candidates: ['Task A', 'Task B'],
              include_vault_context: true,
            },
          },
        ],
      },
      { content: 'Ranked without vault context.', toolCalls: [] },
    ];
    let step = 0;
    const model: ToolModel = {
      async chat(messages) {
        const last = messages[messages.length - 1];
        if (last?.role === 'tool') toolReplies.push(last.content);
        return replies[step++] ?? { content: '', toolCalls: [] };
      },
    };

    const { toolbox, calls } = scriptedToolbox(() => ({
      isError: false,
      text: '{}',
    }));
    const { term } = fakeTerm(['/quit']);

    const code = await run(['plan', 'Rank', 'Task A', 'vs', 'Task B'], {
      term,
      env: { OLLAMA_MODEL: 'qwen2.5:7b' },
      planningModel: () => model,
      planningToolbox: async () => toolbox,
      decisionModel: () => decisionModel,
    });

    expect(code).toBe(0);
    expect(calls).toHaveLength(0);
    expect(rankRequests).toHaveLength(1);
    expect(rankRequests[0]?.vaultContext).toBeUndefined();
    expect(toolReplies[0]).toContain('"locality": "remote"');
    expect(toolReplies[0]).toContain('"usedVaultContext": false');
    expect(toolReplies[1]).toMatch(/remote|loopback/i);
  });
});
