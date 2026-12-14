import { SystemClock } from '@ai-coach/adapter-local-state';
import { OllamaToolModel } from '@ai-coach/adapter-ollama';
import { McpPlanningToolbox } from '@ai-coach/adapter-vault-mcp';
import {
  buildPlanningSystemPrompt,
  PlanningSession,
  type ExecutedWrite,
  type WritePreview,
} from '@ai-coach/application';
import type { AdapterOverrides } from '../../composition.js';
import { planningOllamaOptions, type CoachConfig } from '../../config.js';
import { confirm, paint, type Terminal } from '../../terminal/index.js';
import { loadPlanningAgentDefinition } from './definition.js';
import { loadPlanningSkills } from './skills.js';

export interface PlanCommandContext {
  today?: string;
  overrides?: AdapterOverrides;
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

export async function plan(
  config: CoachConfig,
  term: Terminal,
  args: string[],
  context: PlanCommandContext = {},
): Promise<void> {
  const { definition, repoRoot } = loadPlanningAgentDefinition();
  const skills = loadPlanningSkills(repoRoot, definition.skills);
  const model = context.overrides?.planningModel
    ? context.overrides.planningModel(config)
    : new OllamaToolModel(planningOllamaOptions(config));

  const toolbox = context.overrides?.planningToolbox
    ? await context.overrides.planningToolbox(config)
    : await McpPlanningToolbox.connect({
        serverBin: config.docsMcpBin,
        vault: config.vault,
      });

  try {
    const clock = new SystemClock(context.today);
    const coreSkillContent = skills.read('vault-planning');
    const systemPrompt = buildPlanningSystemPrompt({
      definition,
      today: clock.today(),
      language: config.sparring.language,
      skills: skills.list(),
      ...(coreSkillContent
        ? {
            preloadedSkill: {
              name: 'vault-planning',
              content: coreSkillContent,
            },
          }
        : {}),
    });

    const session = new PlanningSession({
      model,
      toolbox,
      systemPrompt,
      skills,
    });
    await session.init();

    const modelName =
      config.planning.model ?? config.ollama.model ?? 'local model';
    term.print(
      paint(
        'dim',
        `Local planning agent (${modelName}, planning profile). Type /quit to exit.`,
      ),
    );

    const runTurn = async (input: string): Promise<void> => {
      const result = await session.send(input, {
        onReadTool: (tool, toolArgs) => {
          const detail =
            tool === 'read_skill' && typeof toolArgs['skill'] === 'string'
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

    const initial = args.join(' ').trim();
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
