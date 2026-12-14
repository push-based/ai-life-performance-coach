import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PlanningAgentDefinition } from '@ai-coach/application';
import { z } from 'zod';
import { ConfigError } from '../../config.js';

const PlanningAgentDefinitionSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  profile: z.string().min(1),
  skills: z.array(z.string().min(1)).min(1),
  instructions: z.array(z.string().min(1)).min(1),
});

export interface LoadedPlanningAgentDefinition {
  definition: PlanningAgentDefinition;
  repoRoot: string;
}

function findRepoRoot(startDir: string): string | null {
  let current = startDir;
  for (let depth = 0; depth < 10; depth++) {
    const candidate = join(current, '.agents', 'definitions', 'planning.json');
    if (existsSync(candidate)) return current;
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return null;
}

export function loadPlanningAgentDefinition(
  startDir = dirname(fileURLToPath(import.meta.url)),
): LoadedPlanningAgentDefinition {
  const repoRoot = findRepoRoot(startDir);
  if (!repoRoot) {
    throw new ConfigError(
      'Planning agent definition (.agents/definitions/planning.json) not found.',
    );
  }
  const path = join(repoRoot, '.agents', 'definitions', 'planning.json');
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    throw new ConfigError(
      `Invalid planning agent definition at ${path}: ${(err as Error).message}`,
    );
  }
  const parsed = PlanningAgentDefinitionSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ConfigError(
      `Invalid planning agent definition at ${path}: ${z.prettifyError(parsed.error)}`,
    );
  }
  return { definition: parsed.data, repoRoot };
}
