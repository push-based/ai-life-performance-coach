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
  name: 'edit_note',
  description: 'Edit note',
  inputSchema: {
    type: 'object',
    properties: {
      path: { type: 'string' },
      execute: { type: 'boolean' },
      versions: { type: 'object' },
    },
    required: ['path'],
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

describe('coach write', () => {
  it('runs a writing conversation against localhost Ollama only', async () => {
    const urls: string[] = [];
    const fakeFetch: typeof fetch = async (input) => {
      urls.push(String(input));
      return new Response(
        JSON.stringify({
          message: {
            role: 'assistant',
            content: 'Let us review your Technical Blog persona first.',
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };
    const { toolbox, closed } = scriptedToolbox(() => ({
      isError: false,
      text: '{}',
    }));
    const { term, out } = fakeTerm(['Audit my writing persona', '/quit']);

    const code = await run(['write'], {
      term,
      env: {
        OLLAMA_MODEL: 'qwen2.5:7b',
        OLLAMA_HOST: 'http://127.0.0.1:11434',
      },
      writingModel: (config) =>
        new OllamaToolModel({
          model: config.ollama.model!,
          host: config.ollama.host,
          fetch: fakeFetch,
        }),
      writingToolbox: async () => toolbox,
    });

    expect(code).toBe(0);
    expect(urls).toEqual(['http://127.0.0.1:11434/api/chat']);
    expect(out.join('\n')).toContain('Local writing agent');
    expect(out.join('\n')).toContain(
      'Let us review your Technical Blog persona first.',
    );
    expect(closed()).toBe(true);
  });

  it('refuses to start when Ollama host is not localhost', async () => {
    const { term, out } = fakeTerm([]);
    const toolboxSpy = vi.fn();

    const code = await run(['write'], {
      term,
      env: {
        OLLAMA_MODEL: 'qwen2.5:7b',
        OLLAMA_HOST: 'https://remote-ollama.example.com',
      },
      writingToolbox: toolboxSpy,
    });

    expect(code).toBe(1);
    expect(toolboxSpy).not.toHaveBeenCalled();
    expect(out.join('\n')).toContain('loopback');
  });

  it('exposes writing-persona skill via read_skill', async () => {
    const receivedMessages: (readonly AgentMessage[])[] = [];
    const replies: ToolModelReply[] = [
      {
        content: '',
        toolCalls: [
          {
            name: 'read_skill',
            arguments: { skill: 'writing-persona' },
          },
        ],
      },
      { content: 'Loaded writing-persona skill.', toolCalls: [] },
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

    const code = await run(['write', 'create', 'a', 'writing', 'persona'], {
      term,
      env: { OLLAMA_MODEL: 'qwen2.5:7b' },
      writingModel: () => model,
      writingToolbox: async () => toolbox,
    });

    expect(code).toBe(0);
    const toolReplies = (receivedMessages[1] ?? []).filter(
      (m) => m.role === 'tool',
    );
    expect(toolReplies).toHaveLength(1);
    expect(toolReplies[0]?.content).toContain('2.Areas/Writing/Personas/');
  });

  it('enforces preview -> confirm -> execute with versions and handles decline', async () => {
    const replies: ToolModelReply[] = [
      {
        content: '',
        toolCalls: [
          {
            name: 'edit_note',
            arguments: {
              path: '2.Areas/Writing/Personas/Technical Blog.md',
              execute: true,
              versions: { spoofed: 'v0' },
            },
          },
        ],
      },
      { content: 'Updated Technical Blog persona.', toolCalls: [] },
      {
        content: '',
        toolCalls: [
          {
            name: 'edit_note',
            arguments: {
              path: '2.Areas/Writing/Personas/Book.md',
            },
          },
        ],
      },
      { content: 'Understood, Book persona was not updated.', toolCalls: [] },
    ];
    let index = 0;
    const model: ToolModel = {
      async chat() {
        return replies[index++] ?? { content: '', toolCalls: [] };
      },
    };
    const { toolbox, calls } = scriptedToolbox((_name, args) => {
      const notePath = String(args['path']);
      if (args['execute'] === false) {
        return {
          isError: false,
          text: JSON.stringify({
            executed: false,
            versions: { [notePath]: 'hash-1' },
            edits: [
              {
                note: notePath,
                before: '- Old rule',
                after: '- New rule',
              },
            ],
          }),
        };
      }
      return {
        isError: false,
        text: JSON.stringify({
          executed: true,
          edits: [
            {
              note: notePath,
              before: '- Old rule',
              after: '- New rule',
            },
          ],
        }),
      };
    });

    const { term, out } = fakeTerm([
      'y',
      'Also update Book persona',
      'n',
      '/quit',
    ]);

    const code = await run(['write', 'Update Technical Blog persona'], {
      term,
      env: { OLLAMA_MODEL: 'qwen2.5:7b' },
      writingModel: () => model,
      writingToolbox: async () => toolbox,
    });

    expect(code).toBe(0);
    expect(calls).toHaveLength(3);
    expect(calls[0]?.args['execute']).toBe(false);
    expect(calls[0]?.args['versions']).toBeUndefined();
    expect(calls[1]?.args['execute']).toBe(true);
    expect(calls[1]?.args['versions']).toEqual({
      '2.Areas/Writing/Personas/Technical Blog.md': 'hash-1',
    });
    expect(calls[2]?.args['execute']).toBe(false);
    expect(out.join('\n')).toContain('Written (edit_note):');
    expect(out.join('\n')).toContain(
      'Cancelled (edit_note) — nothing was written to the vault.',
    );
  });

  it('shows coach write in help output', async () => {
    const { term, out } = fakeTerm([]);
    const code = await run(['help', 'write'], { term });
    expect(code).toBe(0);
    expect(out.join('\n')).toContain('coach write [prompt ...]');
  });
});
