import { OllamaToolModel } from '@ai-coach/adapter-ollama';
import { runLocalAgent } from '../../agent/index.js';
import type { AdapterOverrides } from '../../composition.js';
import { planningOllamaOptions, type CoachConfig } from '../../config.js';
import type { Terminal } from '../../terminal/index.js';

export interface LearnAgentCommandContext {
  today?: string;
  overrides?: AdapterOverrides;
}

export async function learnAgent(
  config: CoachConfig,
  term: Terminal,
  args: string[],
  context: LearnAgentCommandContext = {},
): Promise<void> {
  const model = context.overrides?.learnModel
    ? context.overrides.learnModel(config)
    : new OllamaToolModel(planningOllamaOptions(config));
  const modelName =
    config.planning.model ?? config.ollama.model ?? 'local model';

  await runLocalAgent(config, term, {
    agentName: 'learn',
    args,
    model,
    modelName,
    today: context.today,
    ...(context.overrides?.learnToolbox
      ? { toolbox: () => context.overrides!.learnToolbox!(config) }
      : {}),
  });
}
