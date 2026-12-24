import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { LocalAgentDefinition } from '@ai-coach/application';
import { z } from 'zod';
import { ConfigError } from '../config.js';

const AGENT_NAME_RE = /^[a-z0-9-]+$/;

const LocalAgentDefinitionSchema = z.object({
  kind: z.literal('product').optional(),
  name: z.string().min(1),
  description: z.string().min(1),
  mcpServer: z.string().min(1).optional(),
  profile: z.string().min(1),
  extraMcpServers: z
    .array(
      z.object({
        name: z.string().min(1),
        tools: z.array(z.string().min(1)).min(1),
      }),
    )
    .optional(),
  skills: z.array(z.string().min(1)).min(1),
  instructions: z.array(z.string().min(1)).min(1),
});

export interface LoadedAgentDefinition {
  definition: LocalAgentDefinition;
  repoRoot: string;
}

function findRepoRoot(startDir: string, name: string): string | null {
  let current = startDir;
  for (let depth = 0; depth < 10; depth++) {
    const candidate = join(current, '.agents', 'definitions', `${name}.json`);
    if (existsSync(candidate)) return current;
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return null;
}

export function loadAgentDefinition(
  name: string,
  startDir = dirname(fileURLToPath(import.meta.url)),
): LoadedAgentDefinition {
  if (!AGENT_NAME_RE.test(name)) {
    throw new ConfigError(`Invalid agent definition name: ${name}`);
  }
  const repoRoot = findRepoRoot(startDir, name);
  if (!repoRoot) {
    throw new ConfigError(
      `Agent definition (.agents/definitions/${name}.json) not found.`,
    );
  }
  const path = join(repoRoot, '.agents', 'definitions', `${name}.json`);
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    throw new ConfigError(
      `Invalid agent definition at ${path}: ${(err as Error).message}`,
    );
  }
  if (
    raw &&
    typeof raw === 'object' &&
    !Array.isArray(raw) &&
    (raw as Record<string, unknown>)['kind'] === 'contributor'
  ) {
    throw new ConfigError(
      `Agent definition "${name}" is a contributor agent and cannot be run via the local coach CLI.`,
    );
  }
  const parsed = LocalAgentDefinitionSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ConfigError(
      `Invalid agent definition at ${path}: ${z.prettifyError(parsed.error)}`,
    );
  }
  return { definition: parsed.data, repoRoot };
}
