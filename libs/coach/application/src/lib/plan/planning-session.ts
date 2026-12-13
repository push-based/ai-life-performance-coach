import type {
  AgentMessage,
  PlanningToolbox,
  SkillStore,
  ToolDefinition,
  ToolModel,
} from '../ports/planning.js';
import {
  parseWritePayload,
  sanitizeToolForModel,
  stripWriteControlArgs,
} from './write-gate.js';

export interface WritePreview {
  tool: string;
  args: Record<string, unknown>;
  lines: string[];
  warnings: string[];
  versions: Record<string, string>;
  raw: string;
}

export interface ExecutedWrite {
  tool: string;
  lines: string[];
  warnings: string[];
  raw: string;
}

export interface DeclinedWrite {
  tool: string;
  lines: string[];
}

export interface PlanningTurnHooks {
  confirmWrite: (preview: WritePreview) => Promise<boolean>;
  onReadTool?: (tool: string, args: Record<string, unknown>) => void;
  onWriteApplied?: (write: ExecutedWrite) => void;
  onWriteDeclined?: (preview: WritePreview) => void;
  onWriteFailed?: (tool: string, error: string) => void;
}

export interface PlanningTurnResult {
  reply: string;
  writes: ExecutedWrite[];
  declined: DeclinedWrite[];
}

export interface PlanningSessionDeps {
  model: ToolModel;
  toolbox: PlanningToolbox;
  systemPrompt: string;
  skills?: SkillStore;
  maxToolSteps?: number;
}

const DEFAULT_MAX_TOOL_STEPS = 12;
export const READ_SKILL_TOOL_NAME = 'read_skill';

function buildReadSkillTool(skills: SkillStore): ToolDefinition {
  const names = skills.list().map((skill) => skill.name);
  return {
    name: READ_SKILL_TOOL_NAME,
    description:
      'Read a planning skill or companion markdown file declared for this agent (defaults to SKILL.md).',
    inputSchema: {
      type: 'object',
      properties: {
        skill: {
          type: 'string',
          enum: names,
          description: 'The skill name from the available planning skills list',
        },
        file: {
          type: 'string',
          description:
            'Optional markdown filename in the skill folder (defaults to SKILL.md)',
        },
      },
      required: ['skill'],
    },
    readOnly: true,
  };
}

export class PlanningSession {
  private readonly messages: AgentMessage[];
  private readonly maxToolSteps: number;
  private toolsByName = new Map<string, ToolDefinition>();
  private modelTools: ToolDefinition[] = [];
  private initialized = false;

  constructor(private readonly deps: PlanningSessionDeps) {
    this.messages = [{ role: 'system', content: deps.systemPrompt }];
    this.maxToolSteps = deps.maxToolSteps ?? DEFAULT_MAX_TOOL_STEPS;
  }

  async init(): Promise<readonly ToolDefinition[]> {
    const mcpTools = await this.deps.toolbox.listTools();
    const skillTool =
      this.deps.skills && this.deps.skills.list().length > 0
        ? [buildReadSkillTool(this.deps.skills)]
        : [];
    const tools = [...mcpTools, ...skillTool];
    this.toolsByName = new Map(tools.map((tool) => [tool.name, tool]));
    this.modelTools = tools.map(sanitizeToolForModel);
    this.initialized = true;
    return this.modelTools;
  }

  history(): readonly AgentMessage[] {
    return this.messages;
  }

  async send(
    userMessage: string,
    hooks: PlanningTurnHooks,
  ): Promise<PlanningTurnResult> {
    if (!this.initialized) await this.init();

    this.messages.push({ role: 'user', content: userMessage });
    const writes: ExecutedWrite[] = [];
    const declined: DeclinedWrite[] = [];
    let lastReply = '';

    for (let step = 0; step < this.maxToolSteps; step++) {
      const reply = await this.deps.model.chat(this.messages, this.modelTools);
      lastReply = reply.content;
      this.messages.push({
        role: 'assistant',
        content: reply.content,
        ...(reply.toolCalls.length > 0 ? { toolCalls: reply.toolCalls } : {}),
      });

      if (reply.toolCalls.length === 0) {
        return { reply: lastReply, writes, declined };
      }

      for (const call of reply.toolCalls) {
        const tool = this.toolsByName.get(call.name);
        if (!tool) {
          this.messages.push({
            role: 'tool',
            toolName: call.name,
            content: JSON.stringify({
              error: `Unknown tool: ${call.name}`,
            }),
          });
          continue;
        }

        if (call.name === READ_SKILL_TOOL_NAME && this.deps.skills) {
          hooks.onReadTool?.(call.name, call.arguments);
          const skillName =
            typeof call.arguments['skill'] === 'string'
              ? call.arguments['skill']
              : '';
          const fileName =
            typeof call.arguments['file'] === 'string'
              ? call.arguments['file']
              : undefined;
          const content = this.deps.skills.read(skillName, fileName);
          this.messages.push({
            role: 'tool',
            toolName: call.name,
            content:
              content ??
              JSON.stringify({
                error: `Skill file not found: ${skillName}/${fileName ?? 'SKILL.md'}`,
              }),
          });
          continue;
        }

        if (tool.readOnly) {
          hooks.onReadTool?.(call.name, call.arguments);
          const result = await this.deps.toolbox.callTool(
            call.name,
            call.arguments,
          );
          this.messages.push({
            role: 'tool',
            toolName: call.name,
            content: result.text,
          });
          continue;
        }

        const cleanArgs = stripWriteControlArgs(call.arguments);
        const previewRaw = await this.deps.toolbox.callTool(call.name, {
          ...cleanArgs,
          execute: false,
        });

        if (previewRaw.isError) {
          this.messages.push({
            role: 'tool',
            toolName: call.name,
            content: previewRaw.text,
          });
          continue;
        }

        const parsedPreview = parseWritePayload(previewRaw.text);
        if (parsedPreview.errors.length > 0) {
          this.messages.push({
            role: 'tool',
            toolName: call.name,
            content: previewRaw.text,
          });
          continue;
        }

        if (!parsedPreview.hasChanges) {
          this.messages.push({
            role: 'tool',
            toolName: call.name,
            content: JSON.stringify({
              executed: false,
              noChanges: true,
              message: 'Preview produced no vault changes.',
            }),
          });
          continue;
        }

        const preview: WritePreview = {
          tool: call.name,
          args: cleanArgs,
          lines: parsedPreview.lines,
          warnings: parsedPreview.warnings,
          versions: parsedPreview.versions,
          raw: previewRaw.text,
        };

        const confirmed = await hooks.confirmWrite(preview);
        if (!confirmed) {
          declined.push({ tool: call.name, lines: preview.lines });
          hooks.onWriteDeclined?.(preview);
          this.messages.push({
            role: 'tool',
            toolName: call.name,
            content: JSON.stringify({
              executed: false,
              cancelledByUser: true,
              message:
                'The user declined this write. Nothing was written to the vault.',
            }),
          });
          continue;
        }

        const execRaw = await this.deps.toolbox.callTool(call.name, {
          ...cleanArgs,
          execute: true,
          versions: preview.versions,
        });

        if (execRaw.isError) {
          hooks.onWriteFailed?.(call.name, execRaw.text);
          this.messages.push({
            role: 'tool',
            toolName: call.name,
            content: execRaw.text,
          });
          continue;
        }

        const parsedExec = parseWritePayload(execRaw.text);
        if (!parsedExec.executed || parsedExec.errors.length > 0) {
          const reason =
            parsedExec.errors.join('; ') || 'Write was not applied.';
          hooks.onWriteFailed?.(call.name, reason);
          this.messages.push({
            role: 'tool',
            toolName: call.name,
            content: execRaw.text,
          });
          continue;
        }

        const executed: ExecutedWrite = {
          tool: call.name,
          lines: parsedExec.lines,
          warnings: parsedExec.warnings,
          raw: execRaw.text,
        };
        writes.push(executed);
        hooks.onWriteApplied?.(executed);
        this.messages.push({
          role: 'tool',
          toolName: call.name,
          content: execRaw.text,
        });
      }
    }

    return { reply: lastReply, writes, declined };
  }
}
