import { BasalDecisionModel } from '@ai-coach/adapter-basal';
import { SystemClock } from '@ai-coach/adapter-local-state';
import { McpVault } from '@ai-coach/adapter-vault-mcp';
import {
  Deciding,
  type Clock,
  type DecisionModel,
  type Library,
  type NotesRepository,
} from '@ai-coach/application';
import { basalOptionsFromConfig, type CoachMcpConfig } from './config.js';

export interface CoachMcpContext {
  deciding: Deciding;
  close(): Promise<void>;
}

export interface ComposeCoachMcpOverrides {
  decisionModel?: (config: CoachMcpConfig) => DecisionModel;
  notes?: NotesRepository;
  library?: Library;
  clock?: Clock;
}

class LazyVaultBridge {
  private connection: Promise<McpVault> | undefined;
  readonly proxy: NotesRepository & Library;

  constructor(
    private readonly serverBin: string,
    private readonly vault: string,
  ) {
    this.proxy = new Proxy({} as NotesRepository & Library, {
      get: (_target, prop) => {
        return async (...args: unknown[]) => {
          const connected = await this.connect();
          const method = connected[prop as keyof McpVault] as (
            ...a: unknown[]
          ) => unknown;
          return method.apply(connected, args);
        };
      },
    });
  }

  private connect(): Promise<McpVault> {
    if (!this.connection) {
      this.connection = McpVault.connect({
        serverBin: this.serverBin,
        vault: this.vault,
      });
    }
    return this.connection;
  }

  async close(): Promise<void> {
    if (!this.connection) return;
    const vault = await this.connection;
    await vault.close();
  }
}

export function composeCoachMcp(
  config: CoachMcpConfig,
  overrides: ComposeCoachMcpOverrides = {},
): CoachMcpContext {
  const model = overrides.decisionModel
    ? overrides.decisionModel(config)
    : new BasalDecisionModel(basalOptionsFromConfig(config));

  const bridge =
    !overrides.notes && !overrides.library && config.vault
      ? new LazyVaultBridge(config.docsMcpBin, config.vault)
      : undefined;

  const notes = overrides.notes ?? bridge?.proxy;
  const library = overrides.library ?? bridge?.proxy;
  const clock = overrides.clock ?? new SystemClock(config.today);

  const deciding = new Deciding({
    model,
    notes,
    library,
    clock,
    language: config.language,
  });

  return {
    deciding,
    close: async () => {
      await bridge?.close();
    },
  };
}
