import type { VaultClientOptions } from '../client/vault-client.js';
import { McpAgentToolbox } from '../agent/mcp-agent-toolbox.js';

export type PlanningToolboxOptions = Omit<VaultClientOptions, 'profile'>;

export class McpPlanningToolbox {
  static connect(options: PlanningToolboxOptions): Promise<McpAgentToolbox> {
    return McpAgentToolbox.connect({ ...options, profile: 'planning' });
  }
}
