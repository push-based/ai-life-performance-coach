import { SystemClock } from '@ai-coach/adapter-local-state';
import { McpAgentToolbox } from '@ai-coach/adapter-vault-mcp';
import {
  buildLocalAgentSystemPrompt,
  LocalAgentSession,
  READ_SKILL_TOOL_NAME,
  type AgentToolbox,
  type ExecutedWrite,
  type ToolModel,
  type WritePreview,
} from '@ai-coach/application';
import type { CoachConfig } from '../config.js';
import { confirm, paint, type Terminal } from '../terminal/index.js';
import { loadAgentDefinition } from './definition.js';
import { withExtraTools, type LocalAgentTool } from './rank-decisions-tool.js';
import { loadAgentSkills } from './skills.js';

export interface LocalAgentRunOptions {
  agentName: string;
  args: string[];
  model: ToolModel;
  modelName: string;
  toolbox?: () => Promise<AgentToolbox>;
  extraTools?: (baseToolbox: AgentToolbox) => readonly LocalAgentTool[];
  preloadedSkillName?: string;
  extraSkills?: readonly string[];
  today?: string;
  startDir?: string;
}

const EXIT_COMMANDS = new Set(['/quit', '/exit', 'quit', 'exit']);

function printPreview(term: Terminal, preview: WritePreview): void {
  term.print();
  term.print(paint('yellow', `Proposed write (${preview.tool}):`));
  for (const line of preview.lines) {
    term.print(`  ${line}`);
  }
  for (const warning of preview.warnings) {
    term.print(paint('yellow', `  Warning: ${warning}`));
  }
}

function printAppliedWrite(term: Terminal, write: ExecutedWrite): void {
  term.print(paint('green', `Written (${write.tool}):`));
  for (const line of write.lines) {
    term.print(`  ${line}`);
  }
  for (const warning of write.warnings) {
    term.print(paint('yellow', `  Warning: ${warning}`));
  }
}

export async function runLocalAgent(
  config: CoachConfig,
  term: Terminal,
  options: LocalAgentRunOptions,
): Promise<void> {
  const { definition, repoRoot } = loadAgentDefinition(
    options.agentName,
    options.startDir,
  );
  const skillNames = [
    ...new Set([...definition.skills, ...(options.extraSkills ?? [])]),
  ];
  const skills = loadAgentSkills(repoRoot, skillNames);
  const baseToolbox = options.toolbox
    ? await options.toolbox()
    : await McpAgentToolbox.connect({
        serverBin: config.docsMcpBin,
        vault: config.vault,
        profile: definition.profile,
      });
  const toolbox = options.extraTools
    ? withExtraTools(baseToolbox, options.extraTools(baseToolbox))
    : baseToolbox;

  try {
    const clock = new SystemClock(options.today);
    const coreSkillContent = options.preloadedSkillName
      ? skills.read(options.preloadedSkillName)
      : null;
    const systemPrompt = buildLocalAgentSystemPrompt({
      definition,
      today: clock.today(),
      language: config.sparring.language,
      skills: skills.list(),
      ...(options.preloadedSkillName && coreSkillContent
        ? {
            preloadedSkill: {
              name: options.preloadedSkillName,
              content: coreSkillContent,
            },
          }
        : {}),
    });

    const session = new LocalAgentSession({
      model: options.model,
      toolbox,
      systemPrompt,
      skills,
    });
    await session.init();

    term.print(
      paint(
        'dim',
        `Local ${definition.name} agent (${options.modelName}, ${definition.profile} profile). Type /quit to exit.`,
      ),
    );

    const runTurn = async (input: string): Promise<void> => {
      const result = await session.send(input, {
        onReadTool: (tool, toolArgs) => {
          const detail =
            tool === READ_SKILL_TOOL_NAME &&
            typeof toolArgs['skill'] === 'string'
              ? `Loading skill (${toolArgs['skill']}${typeof toolArgs['file'] === 'string' ? `/${toolArgs['file']}` : ''})...`
              : `Reading vault (${tool})...`;
          term.print(paint('dim', detail));
        },
        confirmWrite: async (preview) => {
          printPreview(term, preview);
          return confirm(term, 'Apply these changes?', false);
        },
        onWriteApplied: (write) => {
          printAppliedWrite(term, write);
        },
        onWriteDeclined: (preview) => {
          term.print(
            paint(
              'yellow',
              `Cancelled (${preview.tool}) — nothing was written to the vault.`,
            ),
          );
        },
        onWriteFailed: (tool, error) => {
          term.print(paint('red', `Write failed (${tool}): ${error}`));
        },
      });

      if (result.reply) {
        term.print();
        term.print(result.reply);
      }

      if (result.writes.length === 0) {
        term.print(paint('dim', 'No changes were written to the vault.'));
      }
    };

    const initial = options.args.join(' ').trim();
    if (initial) {
      await runTurn(initial);
    }

    for (;;) {
      const line = await term.ask('\nyou> ');
      if (line === null) break;
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (EXIT_COMMANDS.has(trimmed.toLowerCase())) break;
      await runTurn(trimmed);
    }
  } finally {
    await toolbox.close();
  }
}
