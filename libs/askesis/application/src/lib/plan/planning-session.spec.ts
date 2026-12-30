import type {
  AgentMessage,
  PlanningToolbox,
  RawToolResult,
  SkillStore,
  ToolDefinition,
  ToolModel,
  ToolModelReply,
} from '../ports/planning.js';
import { PlanningSession, type WritePreview } from './planning-session.js';
import { buildPlanningSystemPrompt } from './prompt.js';
import { sanitizeToolForModel, stripWriteControlArgs } from './write-gate.js';

const READ_TOOL: ToolDefinition = {
  name: 'planning_overview',
  description: 'Read planning overview',
  inputSchema: { type: 'object', properties: {} },
  readOnly: true,
};

const WRITE_TOOL: ToolDefinition = {
  name: 'update_task',
  description: 'Update tasks',
  inputSchema: {
    type: 'object',
    properties: {
      updates: { type: 'array' },
      execute: { type: 'boolean' },
      versions: { type: 'object' },
    },
    required: ['updates', 'execute'],
  },
  readOnly: false,
};

function fakeModel(replies: ToolModelReply[]): {
  model: ToolModel;
  receivedTools: (readonly ToolDefinition[])[];
  receivedMessages: (readonly AgentMessage[])[];
} {
  let index = 0;
  const receivedTools: (readonly ToolDefinition[])[] = [];
  const receivedMessages: (readonly AgentMessage[])[] = [];
  const model: ToolModel = {
    async chat(messages, tools) {
      receivedMessages.push([...messages]);
      receivedTools.push([...tools]);
      return replies[index++] ?? { content: '', toolCalls: [] };
    },
  };
  return { model, receivedTools, receivedMessages };
}

function fakeToolbox(
  tools: ToolDefinition[],
  handler: (
    name: string,
    args: Record<string, unknown>,
  ) => Promise<RawToolResult> | RawToolResult,
): {
  toolbox: PlanningToolbox;
  calls: { name: string; args: Record<string, unknown> }[];
} {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  const toolbox: PlanningToolbox = {
    async listTools() {
      return tools;
    },
    async callTool(name, args) {
      calls.push({ name, args });
      return handler(name, args);
    },
    async close() {
      return undefined;
    },
  };
  return { toolbox, calls };
}

describe('write-gate helpers', () => {
  it('strips execute and versions from write tool schemas for the model', () => {
    const sanitized = sanitizeToolForModel(WRITE_TOOL);
    const props = sanitized.inputSchema['properties'] as Record<
      string,
      unknown
    >;
    expect(props['updates']).toBeDefined();
    expect(props['execute']).toBeUndefined();
    expect(props['versions']).toBeUndefined();
    expect(sanitized.inputSchema['required']).toEqual(['updates']);
  });

  it('leaves read-only tool schemas untouched', () => {
    expect(sanitizeToolForModel(READ_TOOL)).toBe(READ_TOOL);
  });

  it('strips execute and versions from tool arguments', () => {
    expect(
      stripWriteControlArgs({
        updates: [{ note: 'A.md' }],
        execute: true,
        versions: { 'A.md': 'spoofed' },
      }),
    ).toEqual({ updates: [{ note: 'A.md' }] });
  });
});

describe('buildPlanningSystemPrompt', () => {
  it('embeds the dedicated planning agent instructions, today, and English/Polish support', () => {
    const prompt = buildPlanningSystemPrompt({
      definition: {
        name: 'planning',
        description: 'Plan your vault',
        profile: 'planning',
        skills: ['vault-planning'],
        instructions: ['You are the dedicated vault planning agent.'],
      },
      today: '2026-12-13',
      language: 'Polish',
    });

    expect(prompt).toContain('You are the dedicated vault planning agent.');
    expect(prompt).toContain('Today is 2026-12-13.');
    expect(prompt).toContain('English and Polish');
    expect(prompt).toContain('Polish');
  });

  it('includes the skill catalog and preloaded vault-planning skill when provided', () => {
    const prompt = buildPlanningSystemPrompt({
      definition: {
        name: 'planning',
        description: 'Plan your vault',
        profile: 'planning',
        skills: ['vault-planning', 'plan-day'],
        instructions: ['You are the dedicated vault planning agent.'],
      },
      today: '2026-12-13',
      skills: [
        {
          name: 'vault-planning',
          description: 'Shared planning rules',
          files: ['SKILL.md', 'rules.md'],
        },
        {
          name: 'plan-day',
          description: 'Plan one day',
          files: ['SKILL.md'],
        },
      ],
      preloadedSkill: {
        name: 'vault-planning',
        content: '# Vault planning core rules',
      },
    });

    expect(prompt).toContain('Available planning skills');
    expect(prompt).toContain(
      '- vault-planning: Shared planning rules (extra files: rules.md)',
    );
    expect(prompt).toContain('- plan-day: Plan one day');
    expect(prompt).toContain('Core skill (vault-planning/SKILL.md):');
    expect(prompt).toContain('# Vault planning core rules');
  });
});

describe('PlanningSession', () => {
  it('executes read-only tools directly without confirmation', async () => {
    const { model, receivedTools } = fakeModel([
      {
        content: '',
        toolCalls: [{ name: 'planning_overview', arguments: {} }],
      },
      { content: 'You have 1 task today.', toolCalls: [] },
    ]);
    const { toolbox, calls } = fakeToolbox([READ_TOOL, WRITE_TOOL], () => ({
      isError: false,
      text: JSON.stringify({ today: '2026-12-13', tasks: ['Buy milk'] }),
    }));

    const session = new PlanningSession({
      model,
      toolbox,
      systemPrompt: 'system',
    });
    const confirmWrite = vi.fn(async () => true);
    const readTools: string[] = [];

    const result = await session.send("What's on today?", {
      confirmWrite,
      onReadTool: (tool) => readTools.push(tool),
    });

    expect(readTools).toEqual(['planning_overview']);
    expect(confirmWrite).not.toHaveBeenCalled();
    expect(calls).toEqual([{ name: 'planning_overview', args: {} }]);
    expect(result.reply).toBe('You have 1 task today.');
    expect(result.writes).toEqual([]);
    const writeSchema = receivedTools[0].find((t) => t.name === 'update_task')!
      .inputSchema['properties'] as Record<string, unknown>;
    expect(writeSchema['execute']).toBeUndefined();
    expect(writeSchema['versions']).toBeUndefined();
  });

  it('enforces preview -> confirm -> execute with preview versions when user confirms', async () => {
    const { model } = fakeModel([
      {
        content: '',
        toolCalls: [
          {
            name: 'update_task',
            arguments: {
              updates: [{ note: '1.Projects/Demo/Demo.md', task: 'Ship it' }],
              execute: true,
              versions: { '1.Projects/Demo/Demo.md': 'hallucinated' },
            },
          },
        ],
      },
      { content: 'Updated the task.', toolCalls: [] },
    ]);
    const { toolbox, calls } = fakeToolbox([WRITE_TOOL], (_name, args) => {
      if (args['execute'] === false) {
        return {
          isError: false,
          text: JSON.stringify({
            executed: false,
            notice: 'PREVIEW ONLY',
            versions: { '1.Projects/Demo/Demo.md': 'v-real-123' },
            errors: [],
            warnings: [],
            edits: [
              {
                note: '1.Projects/Demo/Demo.md',
                fileLine: 10,
                before: '- [ ] Ship it ⏳ 2026-12-13',
                after: '- [ ] Ship it ⏳ 2026-12-14',
              },
            ],
          }),
        };
      }
      return {
        isError: false,
        text: JSON.stringify({
          executed: true,
          versions: { '1.Projects/Demo/Demo.md': 'v-real-123' },
          errors: [],
          warnings: [],
          edits: [
            {
              note: '1.Projects/Demo/Demo.md',
              fileLine: 10,
              before: '- [ ] Ship it ⏳ 2026-12-13',
              after: '- [ ] Ship it ⏳ 2026-12-14',
            },
          ],
        }),
      };
    });

    const session = new PlanningSession({
      model,
      toolbox,
      systemPrompt: 'system',
    });
    const previews: WritePreview[] = [];
    const applied: string[][] = [];

    const result = await session.send('Move Ship it to tomorrow', {
      confirmWrite: async (preview) => {
        previews.push(preview);
        return true;
      },
      onWriteApplied: (write) => applied.push(write.lines),
    });

    expect(calls).toEqual([
      {
        name: 'update_task',
        args: {
          updates: [{ note: '1.Projects/Demo/Demo.md', task: 'Ship it' }],
          execute: false,
        },
      },
      {
        name: 'update_task',
        args: {
          updates: [{ note: '1.Projects/Demo/Demo.md', task: 'Ship it' }],
          execute: true,
          versions: { '1.Projects/Demo/Demo.md': 'v-real-123' },
        },
      },
    ]);
    expect(previews).toHaveLength(1);
    expect(previews[0].versions).toEqual({
      '1.Projects/Demo/Demo.md': 'v-real-123',
    });
    expect(applied).toHaveLength(1);
    expect(applied[0].join('\n')).toContain('- [ ] Ship it ⏳ 2026-12-14');
    expect(result.writes).toHaveLength(1);
    expect(result.declined).toHaveLength(0);
  });

  it('never executes when the user declines the preview', async () => {
    const { model } = fakeModel([
      {
        content: '',
        toolCalls: [
          {
            name: 'update_task',
            arguments: {
              updates: [{ note: 'A.md', task: 'Call Alex' }],
              execute: true,
            },
          },
        ],
      },
      { content: 'Okay, I left it untouched.', toolCalls: [] },
    ]);
    const { toolbox, calls } = fakeToolbox([WRITE_TOOL], () => ({
      isError: false,
      text: JSON.stringify({
        executed: false,
        notice: 'PREVIEW ONLY',
        versions: { 'A.md': 'v1' },
        errors: [],
        warnings: [],
        edits: [
          {
            note: 'A.md',
            fileLine: 3,
            before: '- [ ] Call Alex',
            after: '- [x] Call Alex ✅ 2026-12-13',
          },
        ],
      }),
    }));

    const session = new PlanningSession({
      model,
      toolbox,
      systemPrompt: 'system',
    });
    const onWriteApplied = vi.fn();
    const onWriteDeclined = vi.fn();

    const result = await session.send('Mark Call Alex done', {
      confirmWrite: async () => false,
      onWriteApplied,
      onWriteDeclined,
    });

    expect(calls).toHaveLength(1);
    expect(calls[0].args['execute']).toBe(false);
    expect(onWriteApplied).not.toHaveBeenCalled();
    expect(onWriteDeclined).toHaveBeenCalledTimes(1);
    expect(result.writes).toEqual([]);
    expect(result.declined).toHaveLength(1);
  });

  it('reports zero writes when the model claims a change without calling a write tool', async () => {
    const { model } = fakeModel([
      { content: 'Done! I rescheduled your task to tomorrow.', toolCalls: [] },
    ]);
    const { toolbox, calls } = fakeToolbox([READ_TOOL, WRITE_TOOL], () => ({
      isError: false,
      text: '{}',
    }));

    const session = new PlanningSession({
      model,
      toolbox,
      systemPrompt: 'system',
    });

    const result = await session.send('Move my task to tomorrow', {
      confirmWrite: async () => true,
    });

    expect(calls).toEqual([]);
    expect(result.writes).toEqual([]);
    expect(result.reply).toContain('rescheduled');
  });

  it('serves read_skill locally from SkillStore without calling the MCP server', async () => {
    const skills: SkillStore = {
      list: () => [
        {
          name: 'plan-day',
          description: 'Plan one day',
          files: ['SKILL.md'],
        },
      ],
      read: (skill, file = 'SKILL.md') =>
        skill === 'plan-day' && file === 'SKILL.md'
          ? '# Plan day instructions'
          : null,
    };
    const { model, receivedTools, receivedMessages } = fakeModel([
      {
        content: '',
        toolCalls: [{ name: 'read_skill', arguments: { skill: 'plan-day' } }],
      },
      { content: 'Loaded plan-day.', toolCalls: [] },
    ]);
    const { toolbox, calls } = fakeToolbox([READ_TOOL], () => ({
      isError: false,
      text: '{}',
    }));

    const session = new PlanningSession({
      model,
      toolbox,
      systemPrompt: 'system',
      skills,
    });
    const readTools: string[] = [];

    const result = await session.send('Plan my day', {
      confirmWrite: async () => true,
      onReadTool: (tool) => readTools.push(tool),
    });

    expect(calls).toEqual([]);
    expect(readTools).toEqual(['read_skill']);
    expect(receivedTools[0].some((t) => t.name === 'read_skill')).toBe(true);
    const toolMessage = receivedMessages[1].find((m) => m.role === 'tool');
    expect(toolMessage?.content).toBe('# Plan day instructions');
    expect(result.reply).toBe('Loaded plan-day.');
  });
});
