import { OllamaToolModel } from '@ai-coach/adapter-ollama';
import type {
  AgentMessage,
  AgentToolbox,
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
  name: 'list_notes',
  description: 'List notes',
  inputSchema: { type: 'object', properties: {} },
  readOnly: true,
};

const WRITE_TOOL: ToolDefinition = {
  name: 'create_workstream',
  description: 'Create workstream',
  inputSchema: {
    type: 'object',
    properties: {
      project: { type: 'string' },
      name: { type: 'string' },
      execute: { type: 'boolean' },
      versions: { type: 'object' },
    },
    required: ['project', 'name'],
  },
  readOnly: false,
};

function scriptedToolbox(
  handler: (
    name: string,
    args: Record<string, unknown>,
  ) => RawToolResult | Promise<RawToolResult>,
): {
  toolbox: AgentToolbox;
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

describe('coach organize', () => {
  it('US-01: runs an organizing conversation against localhost Ollama only', async () => {
    const urls: string[] = [];
    const fakeFetch: typeof fetch = async (input) => {
      urls.push(String(input));
      return new Response(
        JSON.stringify({
          message: {
            role: 'assistant',
            content: 'Meetups 2027 has two active workstreams.',
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };
    const { toolbox, closed } = scriptedToolbox(() => ({
      isError: false,
      text: '{}',
    }));
    const { term, out } = fakeTerm(['Audit my projects', '/quit']);

    const code = await run(['organize'], {
      term,
      env: {
        OLLAMA_MODEL: 'qwen2.5:7b',
        OLLAMA_HOST: 'http://127.0.0.1:11434',
      },
      organizeModel: (config) =>
        new OllamaToolModel({
          model: config.ollama.model!,
          host: config.ollama.host,
          fetch: fakeFetch,
        }),
      organizeToolbox: async () => toolbox,
    });

    expect(code).toBe(0);
    expect(urls).toEqual(['http://127.0.0.1:11434/api/chat']);
    expect(out.join('\n')).toContain('Local organize-projects agent');
    expect(out.join('\n')).toContain(
      'Meetups 2027 has two active workstreams.',
    );
    expect(closed()).toBe(true);
  });

  it('US-01: refuses to start when Ollama host is not localhost', async () => {
    const { term, out } = fakeTerm([]);
    const toolboxSpy = vi.fn();

    const code = await run(['organize'], {
      term,
      env: {
        OLLAMA_MODEL: 'qwen2.5:7b',
        OLLAMA_HOST: 'https://remote-ollama.example.com',
      },
      organizeToolbox: toolboxSpy,
    });

    expect(code).toBe(1);
    expect(toolboxSpy).not.toHaveBeenCalled();
    expect(out.join('\n')).toContain('loopback');
  });

  it('FR-002: preloads organize-projects SKILL.md and exposes read_skill for companion files', async () => {
    const receivedMessages: (readonly AgentMessage[])[] = [];
    const replies: ToolModelReply[] = [
      {
        content: '',
        toolCalls: [
          {
            name: 'read_skill',
            arguments: { skill: 'organize-projects', file: 'tools.md' },
          },
          {
            name: 'read_skill',
            arguments: { skill: 'vault-planning', file: 'conventions.md' },
          },
          {
            name: 'read_skill',
            arguments: { skill: 'vault-planning', file: 'rules.md' },
          },
        ],
      },
      { content: 'Loaded companion skill files.', toolCalls: [] },
    ];
    let index = 0;
    const model: ToolModel = {
      async chat(messages) {
        receivedMessages.push([...messages]);
        return replies[index++] ?? { content: '', toolCalls: [] };
      },
    };
    const { toolbox } = scriptedToolbox(() => ({ isError: false, text: '{}' }));
    const { term } = fakeTerm(['/quit']);

    const code = await run(['organize', 'check', 'my', 'structure'], {
      term,
      env: { OLLAMA_MODEL: 'qwen2.5:7b' },
      organizeModel: () => model,
      organizeToolbox: async () => toolbox,
    });

    expect(code).toBe(0);
    const systemPrompt = receivedMessages[0]?.[0]?.content ?? '';
    expect(systemPrompt).toContain('Core skill (organize-projects/SKILL.md):');
    const toolReplies = (receivedMessages[1] ?? []).filter(
      (m) => m.role === 'tool',
    );
    expect(toolReplies).toHaveLength(3);
    for (const msg of toolReplies) {
      expect(msg.content).not.toContain('Skill file not found');
      expect(msg.content.length).toBeGreaterThan(20);
    }
  });

  it('US-02: enforces preview -> confirm -> execute with versions and handles decline', async () => {
    const replies: ToolModelReply[] = [
      {
        content: '',
        toolCalls: [
          {
            name: 'create_workstream',
            arguments: {
              project: 'Meetups 2027',
              name: 'Speakers',
              execute: true,
              versions: { spoofed: 'v0' },
            },
          },
        ],
      },
      { content: 'Created Speakers.', toolCalls: [] },
      {
        content: '',
        toolCalls: [
          {
            name: 'create_workstream',
            arguments: {
              project: 'Meetups 2027',
              name: 'Sponsors',
            },
          },
        ],
      },
      { content: 'Understood, Sponsors was not created.', toolCalls: [] },
    ];
    let index = 0;
    const model: ToolModel = {
      async chat() {
        return replies[index++] ?? { content: '', toolCalls: [] };
      },
    };
    const { toolbox, calls } = scriptedToolbox((_name, args) => {
      const ws = String(args['name']);
      if (args['execute'] === false) {
        return {
          isError: false,
          text: JSON.stringify({
            executed: false,
            versions: { [`1.Projects/Meetups 2027/${ws}.md`]: 'hash-1' },
            files: [
              {
                path: `1.Projects/Meetups 2027/${ws}.md`,
                action: 'create',
              },
            ],
          }),
        };
      }
      return {
        isError: false,
        text: JSON.stringify({
          executed: true,
          files: [
            {
              path: `1.Projects/Meetups 2027/${ws}.md`,
              action: 'create',
            },
          ],
        }),
      };
    });

    const { term, out } = fakeTerm(['y', 'Also add Sponsors', 'n', '/quit']);

    const code = await run(['organize', 'Start Speakers workstream'], {
      term,
      env: { OLLAMA_MODEL: 'qwen2.5:7b' },
      organizeModel: () => model,
      organizeToolbox: async () => toolbox,
    });

    expect(code).toBe(0);
    expect(calls).toHaveLength(3);
    expect(calls[0]?.args['execute']).toBe(false);
    expect(calls[0]?.args['versions']).toBeUndefined();
    expect(calls[1]?.args['execute']).toBe(true);
    expect(calls[1]?.args['versions']).toEqual({
      '1.Projects/Meetups 2027/Speakers.md': 'hash-1',
    });
    expect(calls[2]?.args['execute']).toBe(false);
    expect(out.join('\n')).toContain('Written (create_workstream):');
    expect(out.join('\n')).toContain(
      'Cancelled (create_workstream) — nothing was written to the vault.',
    );
  });

  it('shows coach organize in help output', async () => {
    const { term, out } = fakeTerm([]);
    const code = await run(['help', 'organize'], { term });
    expect(code).toBe(0);
    expect(out.join('\n')).toContain('coach organize [prompt ...]');
  });
});
