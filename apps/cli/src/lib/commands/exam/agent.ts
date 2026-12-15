import { OllamaToolModel } from '@ai-coach/adapter-ollama';
import { runLocalAgent } from '../../agent/index.js';
import type { AdapterOverrides } from '../../composition.js';
import { planningOllamaOptions, type CoachConfig } from '../../config.js';
import type { Terminal } from '../../terminal/index.js';

export interface ExamAgentCommandContext {
  today?: string;
  overrides?: AdapterOverrides;
}

export async function examAgent(
  config: CoachConfig,
  term: Terminal,
  args: string[],
  context: ExamAgentCommandContext = {},
): Promise<void> {
  const model = context.overrides?.examModel
    ? context.overrides.examModel(config)
    : new OllamaToolModel(planningOllamaOptions(config));
  const modelName =
    config.planning.model ?? config.ollama.model ?? 'local model';

  await runLocalAgent(config, term, {
    agentName: 'exam',
    args,
    model,
    modelName,
    today: context.today,
    ...(context.overrides?.examToolbox
      ? { toolbox: () => context.overrides!.examToolbox!(config) }
      : {}),
  });
}
