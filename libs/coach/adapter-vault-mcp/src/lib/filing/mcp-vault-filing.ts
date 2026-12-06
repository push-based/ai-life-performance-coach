import {
  type FilingPlan,
  type FilingRequest,
  type VaultFiling,
} from '@ai-coach/application';
import type { VaultClient } from '../client/vault-client.js';
import { translate } from '../shared/translate.js';
import type { FilingResult } from './schemas.js';
import { FilingTools } from './tools.js';

function planOf(result: FilingResult): FilingPlan {
  return {
    actions: result.actions,
    collisions: result.collisions,
    warnings: result.warnings,
    suggestions: result.suggestions ?? [],
    executed: result.executed,
  };
}

export class McpVaultFiling implements VaultFiling {
  private readonly tools: FilingTools;

  constructor(client: VaultClient) {
    this.tools = new FilingTools(client);
  }

  async plan(request: FilingRequest, execute: boolean): Promise<FilingPlan> {
    switch (request.kind) {
      case 'file':
        return planOf(
          await this.tools
            .fileNote({ path: request.path, to: request.to, execute })
            .catch(translate),
        );
      case 'capture':
        return planOf(
          await this.tools
            .capture({
              title: request.title,
              body: request.body,
              ...(request.folder ? { folder: request.folder } : {}),
              execute,
            })
            .catch(translate),
        );
      case 'archive':
        return planOf(
          await this.tools
            .archiveProject({
              project: request.project,
              ...(request.keep?.length ? { keep: request.keep } : {}),
              execute,
            })
            .catch(translate),
        );
      case 'init':
        return planOf(await this.tools.initVault({ execute }).catch(translate));
    }
  }
}
