import { OllamaToolModel } from '@ai-coach/adapter-ollama';
import { runLocalAgent } from '../../agent/index.js';
import type { AdapterOverrides } from '../../composition.js';
import { planningOllamaOptions, type CoachConfig } from '../../config.js';
import type { Terminal } from '../../terminal/index.js';

export interface TeachAgentCommandContext {
  today?: string;
  overrides?: AdapterOverrides;
}

export async function teachAgent(
  config: CoachConfig,
  term: Terminal,
  args: string[],
  context: TeachAgentCommandContext = {},
): Promise<void> {
  const model = context.overrides?.teachModel
    ? context.overrides.teachModel(config)
    : new OllamaToolModel(planningOllamaOptions(config));
  const modelName =
    config.planning.model ?? config.ollama.model ?? 'local model';

  await runLocalAgent(config, term, {
    agentName: 'teach',
    args,
    model,
    modelName,
    today: context.today,
    ...(context.overrides?.teachToolbox
      ? { toolbox: () => context.overrides!.teachToolbox!(config) }
      : {}),
  });
}
