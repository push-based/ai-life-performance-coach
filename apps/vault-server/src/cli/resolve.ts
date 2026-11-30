import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import {
  defaultVaultConfigFile,
  resolveVaultRoot,
  type ResolvedVaultRoot,
} from '@ai-coach/vault-adapter-fs';
import { parseVaultFlags } from './flags.js';

export interface ServeVaultOptions {
  cwd: string;
  argv: string[];
  env: Record<string, string | undefined>;
}

export function workspaceRootsAbove(cwd: string): string[] {
  const roots: string[] = [];
  for (let dir = resolve(cwd); ; dir = dirname(dir)) {
    if (existsSync(join(dir, 'docs-mcp.config.json'))) roots.push(dir);
    if (dirname(dir) === dir) return roots;
  }
}

export function resolveVaultForProcess({
  cwd,
  argv,
  env,
}: ServeVaultOptions): ResolvedVaultRoot {
  const flags = parseVaultFlags(argv);
  const home = env.HOME ?? homedir();
  return resolveVaultRoot({
    flag: flags.vault,
    env: env.DOCS_MCP_VAULT,
    configFile: flags.vaultConfig
      ? resolve(cwd, flags.vaultConfig)
      : defaultVaultConfigFile(home, env.XDG_CONFIG_HOME),
    home,
    cwd,
    protectedRoots: workspaceRootsAbove(cwd),
  });
}
