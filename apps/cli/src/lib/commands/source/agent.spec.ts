import { OllamaToolModel } from '@askesis/adapter-ollama';
import type {
  AgentMessage,
  AgentToolbox,
  RawToolResult,
  ToolDefinition,
  ToolModel,
  ToolModelReply,
} from '@askesis/application';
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
  name: 'list_raw',
  description: 'List raw sources',
  inputSchema: { type: 'object', properties: {} },
  readOnly: true,
};

const WRITE_TOOL: ToolDefinition = {
  name: 'create_concept',
  description: 'Create concept note',
  inputSchema: {
    type: 'object',
    properties: {
      title: { type: 'string' },
      execute: { type: 'boolean' },
      versions: { type: 'object' },
    },
    required: ['title'],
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

describe('coach source agent', () => {
  it('US-02: runs a local source conversation against localhost Ollama only', async () => {
    const urls: string[] = [];
    const fakeFetch: typeof fetch = async (input) => {
      urls.push(String(input));
      return new Response(
        JSON.stringify({
          message: {
            role: 'assistant',
            content: 'You have one unconverted ebook in 3.Resources/0.Raw.',
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };
    const { toolbox, closed } = scriptedToolbox(() => ({
      isError: false,
      text: '{}',
    }));
    const { term, out } = fakeTerm(['What raw books do I have?', '/quit']);

    const code = await run(['source', 'agent'], {
      term,
      env: {
        OLLAMA_MODEL: 'qwen2.5:7b',
        OLLAMA_HOST: 'http://127.0.0.1:11434',
      },
      sourceModel: (config) =>
        new OllamaToolModel({
          model: config.ollama.model!,
          host: config.ollama.host,
          fetch: fakeFetch,
        }),
      sourceToolbox: async () => toolbox,
    });

    expect(code).toBe(0);
    expect(urls).toEqual(['http://127.0.0.1:11434/api/chat']);
    expect(out.join('\n')).toContain('Local source agent');
    expect(out.join('\n')).toContain(
      'You have one unconverted ebook in 3.Resources/0.Raw.',
    );
    expect(closed()).toBe(true);
  });

  it('US-02: refuses to start when Ollama host is not loopback', async () => {
    const { term, out } = fakeTerm([]);
    const toolboxSpy = vi.fn();

    const code = await run(['source', 'agent'], {
      term,
      env: {
        OLLAMA_MODEL: 'qwen2.5:7b',
        OLLAMA_HOST: 'https://remote-ollama.example.com',
      },
      sourceToolbox: toolboxSpy,
    });

    expect(code).toBe(1);
    expect(toolboxSpy).not.toHaveBeenCalled();
    expect(out.join('\n')).toContain('loopback');
  });

  it('exposes ingest, synthesize, and group skills via read_skill', async () => {
    const receivedMessages: (readonly AgentMessage[])[] = [];
    const replies: ToolModelReply[] = [
      {
        content: '',
        toolCalls: [
          { name: 'read_skill', arguments: { skill: 'ingest' } },
          { name: 'read_skill', arguments: { skill: 'synthesize' } },
          { name: 'read_skill', arguments: { skill: 'group' } },
        ],
      },
      { content: 'Loaded all three source skills.', toolCalls: [] },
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

    const code = await run(['source', 'agent', 'ingest', 'this', 'book'], {
      term,
      env: { OLLAMA_MODEL: 'qwen2.5:7b' },
      sourceModel: () => model,
      sourceToolbox: async () => toolbox,
    });

    expect(code).toBe(0);
    const systemPrompt = receivedMessages[0]?.[0]?.content ?? '';
    expect(systemPrompt).toContain('Available source skills');
    const toolReplies = (receivedMessages[1] ?? []).filter(
      (m) => m.role === 'tool',
    );
    expect(toolReplies).toHaveLength(3);
    for (const msg of toolReplies) {
      expect(msg.content).not.toContain('Skill file not found');
    }
  });

  it('US-02: enforces preview -> confirm -> execute with versions and handles decline', async () => {
    const replies: ToolModelReply[] = [
      {
        content: '',
        toolCalls: [
          {
            name: 'create_concept',
            arguments: {
              title: 'Progressive Summarization',
              execute: true,
              versions: { spoofed: 'v0' },
            },
          },
        ],
      },
      { content: 'Created Progressive Summarization.', toolCalls: [] },
      {
        content: '',
        toolCalls: [
          {
            name: 'create_concept',
            arguments: { title: 'Intermediate Packets' },
          },
        ],
      },
      { content: 'Skipped Intermediate Packets.', toolCalls: [] },
    ];
    let index = 0;
    const model: ToolModel = {
      async chat() {
        return replies[index++] ?? { content: '', toolCalls: [] };
      },
    };
    const { toolbox, calls } = scriptedToolbox((_name, args) => {
      const title = String(args['title']);
      if (args['execute'] === false) {
        return {
          isError: false,
          text: JSON.stringify({
            executed: false,
            versions: { [`3.Resources/${title}.md`]: 'hash-1' },
            files: [{ path: `3.Resources/${title}.md`, action: 'create' }],
          }),
        };
      }
      return {
        isError: false,
        text: JSON.stringify({
          executed: true,
          files: [{ path: `3.Resources/${title}.md`, action: 'create' }],
        }),
      };
    });

    const { term, out } = fakeTerm([
      'y',
      'Also create Intermediate Packets',
      'n',
      '/quit',
    ]);

    const code = await run(['source', 'agent', 'synthesize', 'chapter 6'], {
      term,
      env: { OLLAMA_MODEL: 'qwen2.5:7b' },
      sourceModel: () => model,
      sourceToolbox: async () => toolbox,
    });

    expect(code).toBe(0);
    expect(calls).toHaveLength(3);
    expect(calls[0]?.args['execute']).toBe(false);
    expect(calls[0]?.args['versions']).toBeUndefined();
    expect(calls[1]?.args['execute']).toBe(true);
    expect(calls[1]?.args['versions']).toEqual({
      '3.Resources/Progressive Summarization.md': 'hash-1',
    });
    expect(calls[2]?.args['execute']).toBe(false);
    expect(out.join('\n')).toContain('Written (create_concept):');
    expect(out.join('\n')).toContain(
      'Cancelled (create_concept) — nothing was written to the vault.',
    );
  });

  it('shows coach source agent alongside existing source commands in help output', async () => {
    const { term, out } = fakeTerm([]);
    const code = await run(['help', 'source'], { term });
    expect(code).toBe(0);
    const text = out.join('\n');
    expect(text).toContain('askesis source agent [prompt ...]');
    expect(text).toContain('askesis source synthesize [book]');
    expect(text).toContain('askesis source group [book]');
  });
});
