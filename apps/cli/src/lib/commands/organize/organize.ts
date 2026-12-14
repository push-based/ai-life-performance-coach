import { OllamaToolModel } from '@ai-coach/adapter-ollama';
import { runLocalAgent } from '../../agent/index.js';
import type { AdapterOverrides } from '../../composition.js';
import { planningOllamaOptions, type CoachConfig } from '../../config.js';
import type { Terminal } from '../../terminal/index.js';

export interface OrganizeCommandContext {
  today?: string;
  overrides?: AdapterOverrides;
}

export async function organize(
  config: CoachConfig,
  term: Terminal,
  args: string[],
  context: OrganizeCommandContext = {},
): Promise<void> {
  const model = context.overrides?.organizeModel
    ? context.overrides.organizeModel(config)
    : new OllamaToolModel(planningOllamaOptions(config));
  const modelName =
    config.planning.model ?? config.ollama.model ?? 'local model';

  await runLocalAgent(config, term, {
    agentName: 'organize-projects',
    args,
    model,
    modelName,
    preloadedSkillName: 'organize-projects',
    extraSkills: ['vault-planning'],
    today: context.today,
    ...(context.overrides?.organizeToolbox
      ? { toolbox: () => context.overrides!.organizeToolbox!(config) }
      : {}),
  });
}
