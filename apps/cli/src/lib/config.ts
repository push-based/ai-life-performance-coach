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
import {
  DEFAULT_CONTEXT_WINDOW,
  DEFAULT_OLLAMA_HOST,
  type OllamaOptions,
} from '@askesis/adapter-ollama';
import {
  COACHING_STYLES,
  DEFAULT_LADDER,
  sparringRules,
  validateLadder,
  type Ladder,
  type SparringRules,
} from '@askesis/domain';

function defaultVaultMcpServerBin(): string {
  return fileURLToPath(
    new URL('../../../vault-mcp-server/dist/main.js', import.meta.url),
  );
}

function defaultVaultViewServerBin(): string {
  return fileURLToPath(
    new URL('../../../vault-view-server/dist/main.js', import.meta.url),
  );
}

const ConfigFile = z.strictObject({
  vault: z.string().min(1).optional(),
  docsMcpBin: z.string().min(1).optional(),
  vaultViewBin: z.string().min(1).optional(),
  stateDir: z.string().min(1).optional(),
  ollama: z
    .strictObject({
      model: z.string().min(1).optional(),
      checkModel: z.string().min(1).optional(),
      host: z.string().min(1).optional(),
      contextWindow: z.number().int().min(2048).optional(),
    })
    .optional(),
  planning: z
    .strictObject({
      model: z.string().min(1).optional(),
    })
    .optional(),
  judge: z
    .strictObject({
      model: z.string().min(1).optional(),
      fallbackModel: z.string().min(1).optional(),
      thinkingLevel: z.enum(['MEDIUM', 'HIGH']).optional(),
      includeAssertions: z.boolean().optional(),
    })
    .optional(),
  decision: z
    .strictObject({
      provider: z.enum(['basal']).optional(),
      model: z.string().min(1).optional(),
      host: z.string().min(1).optional(),
      apiKey: z.string().min(1).optional(),
    })
    .optional(),
  sparring: z
    .strictObject({
      style: z.enum(['auto', ...COACHING_STYLES]).optional(),
      buzzwords: z.array(z.string()).optional(),
      socraticRules: z.array(z.string()).optional(),
      maxFollowUps: z.number().optional(),
      maxRephrases: z.number().optional(),
      verbatimRunWords: z.number().optional(),
      maxChallengeAttempts: z.number().optional(),
      language: z.string().optional(),
    })
    .optional(),
  ladder: z
    .strictObject({
      firstReviewDays: z.number().optional(),
      failDays: z.number().optional(),
      tier1PassDays: z.number().optional(),
      tier2PassDays: z.array(z.number()).optional(),
    })
    .optional(),
});
type ConfigFile = z.infer<typeof ConfigFile>;

export interface CoachConfig {
  configFile: string | null;
  vault: string | undefined;
  docsMcpBin: string;
  vaultViewBin: string;
  stateDir: string;
  ollama: {
    model: string | undefined;
    checkModel: string | undefined;
    host: string;
    contextWindow: number;
  };
  planning: {
    model: string | undefined;
  };
  judge: {
    model: string | undefined;
    fallbackModel: string | undefined;
    thinkingLevel: 'MEDIUM' | 'HIGH' | undefined;
    includeAssertions: boolean;
  };
  decision: {
    provider: 'basal';
    model: string;
    host: string;
    apiKey: string | undefined;
  };
  sparring: SparringRules;
  ladder: Ladder;
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

export interface LoadConfigOptions {
  file?: string;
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
  options: Required<Omit<LoadConfigOptions, 'file'>>,
  file?: string,
) {
  if (file) {
    const path = expand(file, options.home, options.cwd);
    if (!existsSync(path))
      throw new ConfigError(`Config file not found: ${path}`);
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
    throw new ConfigError(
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
    throw new ConfigError(
      `${path} is not valid JSON: ${(err as Error).message}`,
    );
  }
  const parsed = ConfigFile.safeParse(raw);
  if (!parsed.success) {
    throw new ConfigError(`${path}: ${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}

export function loadConfig(options: LoadConfigOptions = {}): CoachConfig {
  const env = options.env ?? process.env;
  const cwd = options.cwd ?? process.cwd();
  const home = options.home ?? homedir();
  const configFile = findConfigFile({ env, cwd, home }, options.file);
  const file = readConfigFile(configFile);
  const base = configFile ? resolve(configFile, '..') : cwd;
  const path = (p: string | undefined) =>
    p ? expand(p, home, base) : undefined;
  const fromEnv = (name: string) => env[name] || undefined;

  let ladder: Ladder;
  try {
    ladder = validateLadder({ ...DEFAULT_LADDER, ...file.ladder });
  } catch (err) {
    throw new ConfigError(`ladder: ${(err as Error).message}`);
  }
  let sparring: SparringRules;
  try {
    sparring = sparringRules(file.sparring);
  } catch (err) {
    throw new ConfigError(`sparring: ${(err as Error).message}`);
  }

  return {
    configFile,
    vault: fromEnv('DOCS_MCP_VAULT')
      ? expand(env['DOCS_MCP_VAULT']!, home, cwd)
      : path(file.vault),
    docsMcpBin: fromEnv('DOCS_MCP_BIN')
      ? expand(env['DOCS_MCP_BIN']!, home, cwd)
      : (path(file.docsMcpBin) ?? defaultVaultMcpServerBin()),
    vaultViewBin: fromEnv('VAULT_VIEW_BIN')
      ? expand(env['VAULT_VIEW_BIN']!, home, cwd)
      : (path(file.vaultViewBin) ?? defaultVaultViewServerBin()),
    stateDir:
      path(file.stateDir) ??
      join(
        fromEnv('XDG_STATE_HOME') ?? join(home, '.local', 'state'),
        'askesis',
      ),
    ollama: {
      model: fromEnv('OLLAMA_MODEL') ?? file.ollama?.model,
      checkModel: fromEnv('OLLAMA_CHECK_MODEL') ?? file.ollama?.checkModel,
      host: fromEnv('OLLAMA_HOST') ?? file.ollama?.host ?? DEFAULT_OLLAMA_HOST,
      contextWindow:
        contextWindow(fromEnv('OLLAMA_NUM_CTX')) ??
        file.ollama?.contextWindow ??
        DEFAULT_CONTEXT_WINDOW,
    },
    planning: {
      model: fromEnv('OLLAMA_PLAN_MODEL') ?? file.planning?.model,
    },
    judge: {
      model: fromEnv('GEMINI_JUDGE_MODEL') ?? file.judge?.model,
      fallbackModel:
        fromEnv('GEMINI_JUDGE_FALLBACK_MODEL') ?? file.judge?.fallbackModel,
      thinkingLevel:
        thinkingLevel(fromEnv('GEMINI_JUDGE_THINKING_LEVEL')) ??
        file.judge?.thinkingLevel,
      includeAssertions: file.judge?.includeAssertions ?? true,
    },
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
    sparring,
    ladder,
  };
}

function thinkingLevel(
  value: string | undefined,
): 'MEDIUM' | 'HIGH' | undefined {
  if (!value) return undefined;
  const upper = value.toUpperCase();
  if (upper !== 'MEDIUM' && upper !== 'HIGH') {
    throw new ConfigError(
      `GEMINI_JUDGE_THINKING_LEVEL must be MEDIUM or HIGH, got ${value}`,
    );
  }
  return upper;
}

export function ollamaOptions(config: CoachConfig): OllamaOptions {
  if (!config.ollama.model) {
    throw new ConfigError(
      'No Gemma model configured: set OLLAMA_MODEL or ollama.model in askesis.config.json to a model from `ollama list`',
    );
  }
  return {
    model: config.ollama.model,
    host: config.ollama.host,
    contextWindow: config.ollama.contextWindow,
  };
}

export function planningOllamaOptions(config: CoachConfig): OllamaOptions {
  const model = config.planning.model ?? config.ollama.model;
  if (!model) {
    throw new ConfigError(
      'No local model configured for planning: set OLLAMA_PLAN_MODEL / planning.model or OLLAMA_MODEL / ollama.model in askesis.config.json to a model from `ollama list`',
    );
  }
  return {
    model,
    host: config.ollama.host,
    contextWindow: config.ollama.contextWindow,
  };
}

function contextWindow(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const tokens = Number(value);
  if (!Number.isInteger(tokens) || tokens < 2048) {
    throw new ConfigError(
      `OLLAMA_NUM_CTX must be a whole number of tokens, at least 2048, got ${value}`,
    );
  }
  return tokens;
}

function decisionProvider(value: string | undefined): 'basal' | undefined {
  if (!value) return undefined;
  const lower = value.toLowerCase();
  if (lower !== 'basal') {
    throw new ConfigError(`DECISION_PROVIDER must be basal, got ${value}`);
  }
  return lower;
}

export function basalOptions(config: CoachConfig): BasalOptions {
  return {
    model: config.decision.model,
    host: config.decision.host,
    apiKey: config.decision.apiKey,
  };
}
