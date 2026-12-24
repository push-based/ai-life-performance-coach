import type {
  AgentMessage,
  AgentToolbox,
  RawToolResult,
  ToolDefinition,
  ToolModel,
  ToolModelReply,
} from '@ai-coach/application';
import { ConfigError, loadConfig } from '../config.js';
import type { Terminal } from '../terminal/index.js';
import { loadAgentDefinition } from './definition.js';
import { runLocalAgent } from './runner.js';
import { loadAgentSkills } from './skills.js';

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

describe('shared local agent runtime', () => {
  it('loads any valid agent definition from .agents/definitions/<name>.json', () => {
    const loaded = loadAgentDefinition('organize-projects');
    expect(loaded.definition.name).toBe('organize-projects');
    expect(loaded.definition.profile).toBe('organizing');
    expect(loaded.definition.skills).toEqual(['organize-projects']);
    expect(loaded.definition.instructions.length).toBeGreaterThan(0);
  });

  it('rejects invalid or missing agent definition names', () => {
    expect(() => loadAgentDefinition('../planning')).toThrow(ConfigError);
    expect(() => loadAgentDefinition('does-not-exist')).toThrow(ConfigError);
  });

  it('rejects contributor agent definitions in the local coach CLI runner', () => {
    for (const name of ['planner', 'builder', 'reviewer', 'product-designer']) {
      expect(() => loadAgentDefinition(name)).toThrow(ConfigError);
      expect(() => loadAgentDefinition(name)).toThrow(
        /contributor agent and cannot be run via the local coach CLI/,
      );
    }
  });

  it('loads declared skills for non-planning agents', () => {
    const { definition, repoRoot } = loadAgentDefinition('organize-projects');
    const skills = loadAgentSkills(repoRoot, definition.skills);
    expect(skills.list().map((s) => s.name)).toEqual(['organize-projects']);
    expect(skills.read('organize-projects')).toContain('organize-projects');
    expect(skills.read('organize-projects', 'tools.md')).not.toBeNull();
    expect(skills.read('vault-planning')).toBeNull();
  });

  it('runs a non-planning agent with preview -> confirm -> execute write-gate', async () => {
    const receivedMessages: (readonly AgentMessage[])[] = [];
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
              versions: { spoof: 'bad' },
            },
          },
        ],
      },
      {
        content: 'Created the Speakers workstream.',
        toolCalls: [],
      },
    ];
    let replyIndex = 0;
    const model: ToolModel = {
      async chat(messages) {
        receivedMessages.push([...messages]);
        return replies[replyIndex++] ?? { content: '', toolCalls: [] };
      },
    };

    const calls: { name: string; args: Record<string, unknown> }[] = [];
    let closed = false;
    const writeTool: ToolDefinition = {
      name: 'create_workstream',
      description: 'Create a workstream',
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
    const toolbox: AgentToolbox = {
      async listTools() {
        return [writeTool];
      },
      async callTool(name, args): Promise<RawToolResult> {
        calls.push({ name, args });
        if (args['execute'] === false) {
          return {
            isError: false,
            text: JSON.stringify({
              executed: false,
              versions: { '1.Projects/Meetups 2027/Speakers.md': 'v1' },
              files: [
                {
                  path: '1.Projects/Meetups 2027/Speakers.md',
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
                path: '1.Projects/Meetups 2027/Speakers.md',
                action: 'create',
              },
            ],
          }),
        };
      },
      async close() {
        closed = true;
      },
    };

    const config = loadConfig({
      env: {
        OLLAMA_MODEL: 'qwen2.5:7b',
        OLLAMA_HOST: 'http://127.0.0.1:11434',
      },
    });
    const { term, out } = fakeTerm(['y', '/quit']);

    await runLocalAgent(config, term, {
      agentName: 'organize-projects',
      args: ['Start a Speakers workstream for Meetups 2027'],
      model,
      modelName: 'qwen2.5:7b',
      toolbox: async () => toolbox,
      today: '2026-12-14',
    });

    expect(out.join('\n')).toContain(
      'Local organize-projects agent (qwen2.5:7b, organizing profile).',
    );
    expect(receivedMessages[0]?.[0]?.content).toContain(
      'Available organizing skills',
    );
    expect(calls).toHaveLength(2);
    expect(calls[0]?.args['execute']).toBe(false);
    expect(calls[0]?.args['versions']).toBeUndefined();
    expect(calls[1]?.args['execute']).toBe(true);
    expect(calls[1]?.args['versions']).toEqual({
      '1.Projects/Meetups 2027/Speakers.md': 'v1',
    });
    expect(out.join('\n')).toContain('Written (create_workstream):');
    expect(closed).toBe(true);
  });
});
