import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  DEFAULT_BASAL_HOST,
  DEFAULT_BASAL_MODEL,
} from '@askesis/adapter-basal';
import {
  CoachMcpConfigError,
  basalOptionsFromConfig,
  loadCoachMcpConfig,
} from './config.js';

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'coach-mcp-config-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('loadCoachMcpConfig', () => {
  it('returns Basal defaults when no config file or env vars are set', () => {
    const config = loadCoachMcpConfig({ cwd: dir, home: dir, env: {} });
    expect(config.configFile).toBeNull();
    expect(config.vault).toBeUndefined();
    expect(config.decision).toEqual({
      provider: 'basal',
      model: DEFAULT_BASAL_MODEL,
      host: DEFAULT_BASAL_HOST,
      apiKey: undefined,
    });
    expect(basalOptionsFromConfig(config)).toEqual({
      model: DEFAULT_BASAL_MODEL,
      host: DEFAULT_BASAL_HOST,
      apiKey: undefined,
    });
  });

  it('reads vault, decision, and language from askesis.config.json while tolerating other askesis keys', () => {
    writeFileSync(
      join(dir, 'askesis.config.json'),
      JSON.stringify({
        vault: './my-vault',
        ollama: { model: 'gemma3:latest' },
        decision: {
          provider: 'basal',
          model: 'basal-3.0-custom',
          host: 'http://127.0.0.1:8080',
          apiKey: 'secret-key',
        },
        sparring: { language: 'Polish' },
      }),
    );

    const config = loadCoachMcpConfig({ cwd: dir, home: dir, env: {} });
    expect(config.configFile).toBe(join(dir, 'askesis.config.json'));
    expect(config.vault).toBe(join(dir, 'my-vault'));
    expect(config.decision).toEqual({
      provider: 'basal',
      model: 'basal-3.0-custom',
      host: 'http://127.0.0.1:8080',
      apiKey: 'secret-key',
    });
    expect(config.language).toBe('Polish');
  });

  it('applies CLI flag and env overrides in priority order', () => {
    writeFileSync(
      join(dir, 'askesis.config.json'),
      JSON.stringify({
        vault: './file-vault',
        decision: { host: 'http://127.0.0.1:8000', model: 'file-model' },
      }),
    );

    const config = loadCoachMcpConfig({
      cwd: dir,
      home: dir,
      vault: './cli-vault',
      today: '2026-12-07',
      env: {
        DOCS_MCP_VAULT: './env-vault',
        DECISION_HOST: 'https://basal.example.com',
        BASAL_MODEL: 'env-basal',
        DECISION_API_KEY: 'env-key',
      },
    });

    expect(config.vault).toBe(join(dir, 'cli-vault'));
    expect(config.today).toBe('2026-12-07');
    expect(config.decision).toEqual({
      provider: 'basal',
      model: 'env-basal',
      host: 'https://basal.example.com',
      apiKey: 'env-key',
    });
  });

  it('rejects invalid provider, date, and missing explicit config file', () => {
    expect(() =>
      loadCoachMcpConfig({
        cwd: dir,
        home: dir,
        env: { DECISION_PROVIDER: 'unknown' },
      }),
    ).toThrow(CoachMcpConfigError);

    expect(() =>
      loadCoachMcpConfig({
        cwd: dir,
        home: dir,
        env: {},
        today: '12/07/2026',
      }),
    ).toThrow(CoachMcpConfigError);

    expect(() =>
      loadCoachMcpConfig({
        cwd: dir,
        home: dir,
        env: {},
        file: 'does-not-exist.json',
      }),
    ).toThrow(CoachMcpConfigError);
  });

  it('fails fast with migration instructions when coach.config.json exists without askesis.config.json', () => {
    writeFileSync(
      join(dir, 'coach.config.json'),
      JSON.stringify({ vault: './my-vault' }),
    );
    expect(() => loadCoachMcpConfig({ cwd: dir, home: dir, env: {} })).toThrow(
      /askesis\.config\.json/,
    );
  });
});
