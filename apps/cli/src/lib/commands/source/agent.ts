import { OllamaToolModel } from '@ai-coach/adapter-ollama';
import { runLocalAgent } from '../../agent/index.js';
import type { AdapterOverrides } from '../../composition.js';
import { planningOllamaOptions, type CoachConfig } from '../../config.js';
import type { Terminal } from '../../terminal/index.js';

export interface SourceAgentCommandContext {
  today?: string;
  overrides?: AdapterOverrides;
}

export async function sourceAgent(
  config: CoachConfig,
  term: Terminal,
  args: string[],
  context: SourceAgentCommandContext = {},
): Promise<void> {
  const model = context.overrides?.sourceModel
    ? context.overrides.sourceModel(config)
    : new OllamaToolModel(planningOllamaOptions(config));
  const modelName =
    config.planning.model ?? config.ollama.model ?? 'local model';

  await runLocalAgent(config, term, {
    agentName: 'source',
    args,
    model,
    modelName,
    today: context.today,
    ...(context.overrides?.sourceToolbox
      ? { toolbox: () => context.overrides!.sourceToolbox!(config) }
      : {}),
  });
}
