import { OllamaToolModel } from '@ai-coach/adapter-ollama';
import type {
  AgentMessage,
  AgentToolbox,
  RawToolResult,
  ToolDefinition,
  ToolModel,
  ToolModelReply,
} from '@ai-coach/application';
import { run } from '../cli.js';
import type { AdapterOverrides } from '../composition.js';
import type { CoachConfig } from '../config.js';
import type { Terminal } from '../terminal/index.js';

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

function scriptedToolbox(
  tools: readonly ToolDefinition[],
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
        return [...tools];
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

const CLIMB_TOOL: ToolDefinition = {
  name: 'climb',
  description: 'Inspect climb progress',
  inputSchema: { type: 'object', properties: {} },
  readOnly: true,
};

const RECORD_SESSION_TOOL: ToolDefinition = {
  name: 'record_session',
  description: 'Record a practice session',
  inputSchema: {
    type: 'object',
    properties: {
      kind: { type: 'string' },
      tier: { type: 'number' },
      execute: { type: 'boolean' },
    },
    required: ['tier'],
  },
  readOnly: false,
};

const REBUILD_CLIMB_TOOL: ToolDefinition = {
  name: 'rebuild_climb',
  description: 'Rebuild climb summaries',
  inputSchema: {
    type: 'object',
    properties: {
      execute: { type: 'boolean' },
      versions: { type: 'object' },
    },
  },
  readOnly: false,
};

interface DomainCase {
  agentName: 'progress' | 'learn' | 'exam' | 'teach';
  argv: string[];
  expectedSkills: readonly string[];
  modelKey: 'progressModel' | 'learnModel' | 'examModel' | 'teachModel';
  toolboxKey:
    | 'progressToolbox'
    | 'learnToolbox'
    | 'examToolbox'
    | 'teachToolbox';
}

const DOMAIN_CASES: readonly DomainCase[] = [
  {
    agentName: 'progress',
    argv: ['progress', 'agent'],
    expectedSkills: ['progress'],
    modelKey: 'progressModel',
    toolboxKey: 'progressToolbox',
  },
  {
    agentName: 'progress',
    argv: ['climb', 'agent'],
    expectedSkills: ['progress'],
    modelKey: 'progressModel',
    toolboxKey: 'progressToolbox',
  },
  {
    agentName: 'learn',
    argv: ['learn', 'agent'],
    expectedSkills: ['generate', 'elaborate', 'study'],
    modelKey: 'learnModel',
    toolboxKey: 'learnToolbox',
  },
  {
    agentName: 'exam',
    argv: ['exam', 'agent'],
    expectedSkills: ['spar'],
    modelKey: 'examModel',
    toolboxKey: 'examToolbox',
  },
  {
    agentName: 'teach',
    argv: ['teach', 'agent'],
    expectedSkills: ['teach'],
    modelKey: 'teachModel',
    toolboxKey: 'teachToolbox',
  },
];

describe('climb domain local CLI agents', () => {
  for (const c of DOMAIN_CASES) {
    it(`US-02: runs ${c.argv.join(' ')} against localhost Ollama only`, async () => {
      const urls: string[] = [];
      const fakeFetch: typeof fetch = async (input) => {
        urls.push(String(input));
        return new Response(
          JSON.stringify({
            message: {
              role: 'assistant',
              content: `Ready for ${c.agentName}.`,
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      };
      const { toolbox, closed } = scriptedToolbox(
        [CLIMB_TOOL, RECORD_SESSION_TOOL],
        () => ({ isError: false, text: '{}' }),
      );
      const { term, out } = fakeTerm(['Hello', '/quit']);
      const overrides: AdapterOverrides = {
        [c.modelKey]: (config: CoachConfig) =>
          new OllamaToolModel({
            model: config.ollama.model!,
            host: config.ollama.host,
            fetch: fakeFetch,
          }),
        [c.toolboxKey]: async () => toolbox,
      };

      const code = await run(c.argv, {
        term,
        env: {
          OLLAMA_MODEL: 'qwen2.5:7b',
          OLLAMA_HOST: 'http://127.0.0.1:11434',
        },
        ...overrides,
      });

      expect(code).toBe(0);
      expect(urls).toEqual(['http://127.0.0.1:11434/api/chat']);
      expect(out.join('\n')).toContain(`Local ${c.agentName} agent`);
      expect(out.join('\n')).toContain(`Ready for ${c.agentName}.`);
      expect(closed()).toBe(true);
    });

    it(`US-02: refuses ${c.argv.join(' ')} when Ollama host is not loopback`, async () => {
      const { term, out } = fakeTerm([]);
      const toolboxSpy = vi.fn();
      const overrides: AdapterOverrides = {
        [c.toolboxKey]: toolboxSpy,
      };

      const code = await run(c.argv, {
        term,
        env: {
          OLLAMA_MODEL: 'qwen2.5:7b',
          OLLAMA_HOST: 'https://remote-ollama.example.com',
        },
        ...overrides,
      });

      expect(code).toBe(1);
      expect(toolboxSpy).not.toHaveBeenCalled();
      expect(out.join('\n')).toContain('loopback');
    });

    it(`exposes ${c.expectedSkills.join(', ')} skills via read_skill for ${c.argv.join(' ')}`, async () => {
      const receivedMessages: (readonly AgentMessage[])[] = [];
      const replies: ToolModelReply[] = [
        {
          content: '',
          toolCalls: c.expectedSkills.map((skill) => ({
            name: 'read_skill',
            arguments: { skill },
          })),
        },
        { content: 'Loaded skills.', toolCalls: [] },
      ];
      let index = 0;
      const model: ToolModel = {
        async chat(messages) {
          receivedMessages.push([...messages]);
          return replies[index++] ?? { content: '', toolCalls: [] };
        },
      };
      const { toolbox } = scriptedToolbox([CLIMB_TOOL], () => ({
        isError: false,
        text: '{}',
      }));
      const { term } = fakeTerm(['/quit']);
      const overrides: AdapterOverrides = {
        [c.modelKey]: () => model,
        [c.toolboxKey]: async () => toolbox,
      };

      const code = await run([...c.argv, 'start'], {
        term,
        env: { OLLAMA_MODEL: 'qwen2.5:7b' },
        ...overrides,
      });

      expect(code).toBe(0);
      const systemPrompt = receivedMessages[0]?.[0]?.content ?? '';
      expect(systemPrompt).toContain(`Available ${c.agentName} skills`);
      const toolReplies = (receivedMessages[1] ?? []).filter(
        (m) => m.role === 'tool',
      );
      expect(toolReplies).toHaveLength(c.expectedSkills.length);
      for (const msg of toolReplies) {
        expect(msg.content).not.toContain('Skill file not found');
      }
    });
  }

  it('enforces preview -> confirm -> execute with versions for progress agent rebuild_climb', async () => {
    const replies: ToolModelReply[] = [
      {
        content: '',
        toolCalls: [
          {
            name: 'rebuild_climb',
            arguments: { execute: true, versions: { spoofed: 'v0' } },
          },
        ],
      },
      { content: 'Rebuilt climb summaries.', toolCalls: [] },
    ];
    let index = 0;
    const model: ToolModel = {
      async chat() {
        return replies[index++] ?? { content: '', toolCalls: [] };
      },
    };
    const { toolbox, calls } = scriptedToolbox(
      [CLIMB_TOOL, REBUILD_CLIMB_TOOL],
      (_name, args) => {
        if (args['execute'] === false) {
          return {
            isError: false,
            text: JSON.stringify({
              executed: false,
              versions: { '3.Resources/Concept.md': 'hash-1' },
              files: [{ path: '3.Resources/Concept.md', action: 'update' }],
            }),
          };
        }
        return {
          isError: false,
          text: JSON.stringify({
            executed: true,
            files: [{ path: '3.Resources/Concept.md', action: 'update' }],
          }),
        };
      },
    );
    const { term, out } = fakeTerm(['y', '/quit']);

    const code = await run(['progress', 'agent', 'rebuild'], {
      term,
      env: { OLLAMA_MODEL: 'qwen2.5:7b' },
      progressModel: () => model,
      progressToolbox: async () => toolbox,
    });

    expect(code).toBe(0);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.args['execute']).toBe(false);
    expect(calls[0]?.args['versions']).toBeUndefined();
    expect(calls[1]?.args['execute']).toBe(true);
    expect(calls[1]?.args['versions']).toEqual({
      '3.Resources/Concept.md': 'hash-1',
    });
    expect(out.join('\n')).toContain('Written (rebuild_climb):');
  });

  it('enforces preview -> confirm -> decline for exam agent record_session', async () => {
    const replies: ToolModelReply[] = [
      {
        content: '',
        toolCalls: [
          {
            name: 'record_session',
            arguments: { kind: 'spar', tier: 1, execute: true },
          },
        ],
      },
      { content: 'Cancelled recording.', toolCalls: [] },
    ];
    let index = 0;
    const model: ToolModel = {
      async chat() {
        return replies[index++] ?? { content: '', toolCalls: [] };
      },
    };
    const { toolbox, calls } = scriptedToolbox(
      [CLIMB_TOOL, RECORD_SESSION_TOOL],
      () => ({
        isError: false,
        text: JSON.stringify({
          executed: false,
          session_file: 'Coach/sessions/s1.md',
        }),
      }),
    );
    const { term, out } = fakeTerm(['n', '/quit']);

    const code = await run(['exam', 'agent', 'spar'], {
      term,
      env: { OLLAMA_MODEL: 'qwen2.5:7b' },
      examModel: () => model,
      examToolbox: async () => toolbox,
    });

    expect(code).toBe(0);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.args['execute']).toBe(false);
    expect(out.join('\n')).toContain(
      'Cancelled (record_session) — nothing was written to the vault.',
    );
  });

  it('shows agent subcommands alongside existing commands in domain help output', async () => {
    for (const [domain, expected] of [
      ['progress', 'coach progress agent [prompt ...]'],
      ['learn', 'coach learn agent [prompt ...]'],
      ['exam', 'coach exam agent [prompt ...]'],
      ['teach', 'coach teach agent [prompt ...]'],
    ] as const) {
      const { term, out } = fakeTerm([]);
      const code = await run(['help', domain], { term });
      expect(code).toBe(0);
      expect(out.join('\n')).toContain(expected);
    }
  });
});
