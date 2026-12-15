import { OllamaToolModel } from '@ai-coach/adapter-ollama';
import { createRankDecisionsTool, runLocalAgent } from '../../agent/index.js';
import type { AdapterOverrides } from '../../composition.js';
import { planningOllamaOptions, type CoachConfig } from '../../config.js';
import type { Terminal } from '../../terminal/index.js';

export interface PlanCommandContext {
  today?: string;
  overrides?: AdapterOverrides;
}

export async function plan(
  config: CoachConfig,
  term: Terminal,
  args: string[],
  context: PlanCommandContext = {},
): Promise<void> {
  const model = context.overrides?.planningModel
    ? context.overrides.planningModel(config)
    : new OllamaToolModel(planningOllamaOptions(config));
  const modelName =
    config.planning.model ?? config.ollama.model ?? 'local model';

  await runLocalAgent(config, term, {
    agentName: 'planning',
    args,
    model,
    modelName,
    preloadedSkillName: 'vault-planning',
    today: context.today,
    ...(context.overrides?.planningToolbox
      ? { toolbox: () => context.overrides!.planningToolbox!(config) }
      : {}),
    extraTools: (baseToolbox) => [
      createRankDecisionsTool({
        config,
        toolbox: baseToolbox,
        today: context.today,
        decisionModel: context.overrides?.decisionModel?.(config),
      }),
    ],
  });
}
