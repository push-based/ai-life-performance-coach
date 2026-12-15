import { OllamaToolModel } from '@ai-coach/adapter-ollama';
import { runLocalAgent } from '../../agent/index.js';
import type { AdapterOverrides } from '../../composition.js';
import { planningOllamaOptions, type CoachConfig } from '../../config.js';
import type { Terminal } from '../../terminal/index.js';

export interface ProgressAgentCommandContext {
  today?: string;
  overrides?: AdapterOverrides;
}

export async function progressAgent(
  config: CoachConfig,
  term: Terminal,
  args: string[],
  context: ProgressAgentCommandContext = {},
): Promise<void> {
  const model = context.overrides?.progressModel
    ? context.overrides.progressModel(config)
    : new OllamaToolModel(planningOllamaOptions(config));
  const modelName =
    config.planning.model ?? config.ollama.model ?? 'local model';

  await runLocalAgent(config, term, {
    agentName: 'progress',
    args,
    model,
    modelName,
    today: context.today,
    ...(context.overrides?.progressToolbox
      ? { toolbox: () => context.overrides!.progressToolbox!(config) }
      : {}),
  });
}
