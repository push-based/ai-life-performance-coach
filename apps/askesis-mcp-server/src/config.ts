import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  DEFAULT_BASAL_HOST,
  DEFAULT_BASAL_MODEL,
  type BasalOptions,
} from '@askesis/adapter-basal';

function defaultVaultMcpServerBin(): string {
  return fileURLToPath(
    new URL('../../vault-mcp-server/dist/main.js', import.meta.url),
  );
}

const ConfigFile = z.looseObject({
  vault: z.string().min(1).optional(),
  docsMcpBin: z.string().min(1).optional(),
  decision: z
    .strictObject({
      provider: z.enum(['basal']).optional(),
      model: z.string().min(1).optional(),
      host: z.string().min(1).optional(),
      apiKey: z.string().min(1).optional(),
    })
    .optional(),
  sparring: z
    .looseObject({
      language: z.string().optional(),
    })
    .optional(),
});
type ConfigFile = z.infer<typeof ConfigFile>;

export interface CoachMcpConfig {
  configFile: string | null;
  vault: string | undefined;
  docsMcpBin: string;
  decision: {
    provider: 'basal';
    model: string;
    host: string;
    apiKey: string | undefined;
  };
  language: string | undefined;
  today: string | undefined;
}

export class CoachMcpConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CoachMcpConfigError';
  }
}

export interface LoadCoachMcpConfigOptions {
  file?: string;
  vault?: string;
  today?: string;
  env?: NodeJS.ProcessEnv;
  cwd?: string;
  home?: string;
}

function expand(path: string, home: string, base: string): string {
  const tilde =
    path === '~' || path.startsWith('~/') ? join(home, path.slice(1)) : path;
  return resolve(base, tilde);
}

function findConfigFile(
  options: { env: NodeJS.ProcessEnv; cwd: string; home: string },
  file?: string,
): string | null {
  if (file) {
    const path = expand(file, options.home, options.cwd);
    if (!existsSync(path)) {
      throw new CoachMcpConfigError(`Config file not found: ${path}`);
    }
    return path;
  }
  const xdgConfig =
    options.env['XDG_CONFIG_HOME'] || join(options.home, '.config');
  const candidates = [
    join(options.cwd, 'askesis.config.json'),
    join(xdgConfig, 'askesis', 'config.json'),
  ];
  const found = candidates.find((c) => existsSync(c));
  if (found) return found;
  const legacyCandidates = [
    join(options.cwd, 'coach.config.json'),
    join(xdgConfig, 'ai-coach', 'config.json'),
  ];
  const legacy = legacyCandidates.find((c) => existsSync(c));
  if (legacy) {
    throw new CoachMcpConfigError(
      `Found legacy config file at ${legacy}. Rename it to askesis.config.json (or ~/.config/askesis/config.json) and run \`askesis migrate-vault\` to migrate your vault.`,
    );
  }
  return null;
}

function readConfigFile(path: string | null): ConfigFile {
  if (!path) return {};
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    throw new CoachMcpConfigError(
      `${path} is not valid JSON: ${(err as Error).message}`,
    );
  }
  const parsed = ConfigFile.safeParse(raw);
  if (!parsed.success) {
    throw new CoachMcpConfigError(`${path}: ${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}

function decisionProvider(value: string | undefined): 'basal' | undefined {
  if (!value) return undefined;
  const lower = value.toLowerCase();
  if (lower !== 'basal') {
    throw new CoachMcpConfigError(
      `DECISION_PROVIDER must be basal, got ${value}`,
    );
  }
  return lower;
}

export function loadCoachMcpConfig(
  options: LoadCoachMcpConfigOptions = {},
): CoachMcpConfig {
  const env = options.env ?? process.env;
  const cwd = options.cwd ?? process.cwd();
  const home = options.home ?? homedir();
  const configFile = findConfigFile({ env, cwd, home }, options.file);
  const file = readConfigFile(configFile);
  const base = configFile ? resolve(configFile, '..') : cwd;
  const path = (p: string | undefined) =>
    p ? expand(p, home, base) : undefined;
  const fromEnv = (name: string) => env[name] || undefined;

  if (options.today && !/^\d{4}-\d{2}-\d{2}$/.test(options.today)) {
    throw new CoachMcpConfigError('--today must be YYYY-MM-DD');
  }

  const vault = options.vault
    ? expand(options.vault, home, cwd)
    : fromEnv('DOCS_MCP_VAULT')
      ? expand(env['DOCS_MCP_VAULT']!, home, cwd)
      : path(file.vault);

  return {
    configFile,
    vault,
    docsMcpBin: fromEnv('DOCS_MCP_BIN')
      ? expand(env['DOCS_MCP_BIN']!, home, cwd)
      : (path(file.docsMcpBin) ?? defaultVaultMcpServerBin()),
    decision: {
      provider:
        decisionProvider(fromEnv('DECISION_PROVIDER')) ??
        file.decision?.provider ??
        'basal',
      model:
        fromEnv('DECISION_MODEL') ??
        fromEnv('BASAL_MODEL') ??
        file.decision?.model ??
        DEFAULT_BASAL_MODEL,
      host:
        fromEnv('DECISION_HOST') ??
        fromEnv('BASAL_HOST') ??
        file.decision?.host ??
        DEFAULT_BASAL_HOST,
      apiKey:
        fromEnv('DECISION_API_KEY') ??
        fromEnv('BASAL_API_KEY') ??
        file.decision?.apiKey,
    },
    language: file.sparring?.language,
    today: options.today,
  };
}

export function basalOptionsFromConfig(config: CoachMcpConfig): BasalOptions {
  return {
    model: config.decision.model,
    host: config.decision.host,
    apiKey: config.decision.apiKey,
  };
}
