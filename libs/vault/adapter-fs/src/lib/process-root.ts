import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
  defaultVaultConfigFile,
  resolveVaultRoot,
  type ResolvedVaultRoot,
} from './root.js';

export interface ProcessVaultOptions {
  cwd: string;
  argv: string[];
  env: Record<string, string | undefined>;
}

const VAULT_VALUE_FLAGS = ['--vault', '--vault-config'] as const;

function normalizeOptionalValueFlags(
  argv: string[],
  names: readonly string[],
): string[] {
  return argv.map((arg, i) =>
    names.includes(arg) &&
    (argv[i + 1] === undefined || argv[i + 1].startsWith('-'))
      ? `${arg}=`
      : arg,
  );
}

const nonEmptyString = (
  value: string | boolean | undefined,
): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

export function parseVaultFlags(argv: string[]): {
  vault?: string;
  vaultConfig?: string;
} {
  const { values } = parseArgs({
    args: normalizeOptionalValueFlags(argv, VAULT_VALUE_FLAGS),
    options: {
      vault: { type: 'string' },
      'vault-config': { type: 'string' },
    },
    strict: false,
    allowPositionals: true,
  });
  return {
    vault: nonEmptyString(values.vault),
    vaultConfig: nonEmptyString(values['vault-config']),
  };
}

export function parseViewFlags(argv: string[]): {
  hasVault: boolean;
  vault?: string;
  vaultConfig?: string;
  port?: string;
} {
  const { values } = parseArgs({
    args: normalizeOptionalValueFlags(argv, VAULT_VALUE_FLAGS),
    options: {
      vault: { type: 'string' },
      'vault-config': { type: 'string' },
      port: { type: 'string' },
    },
    strict: false,
    allowPositionals: true,
  });
  return {
    hasVault: values.vault !== undefined,
    vault: nonEmptyString(values.vault),
    vaultConfig: nonEmptyString(values['vault-config']),
    port: typeof values.port === 'string' ? values.port : undefined,
  };
}

const WORKSPACE_CONFIG_FILES = [
  'reasonry.config.json',
  'docs-mcp.config.json',
] as const;

export function workspaceRootsAbove(cwd: string): string[] {
  const roots: string[] = [];
  for (let dir = resolve(cwd); ; dir = dirname(dir)) {
    if (WORKSPACE_CONFIG_FILES.some((file) => existsSync(join(dir, file)))) {
      roots.push(dir);
    }
    const embeddedReasonry = join(dir, 'reasonry');
    if (existsSync(join(embeddedReasonry, 'reasonry.config.json'))) {
      roots.push(embeddedReasonry);
    }
    if (dirname(dir) === dir) return roots;
  }
}

export function resolveVaultForProcess({
  cwd,
  argv,
  env,
}: ProcessVaultOptions): ResolvedVaultRoot {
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
