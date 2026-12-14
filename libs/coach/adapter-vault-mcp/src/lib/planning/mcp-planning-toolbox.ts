import {
  UnavailableError,
  type PlanningToolbox,
  type RawToolResult,
  type ToolDefinition,
} from '@ai-coach/application';
import {
  VaultClient,
  type VaultClientOptions,
} from '../client/vault-client.js';

export type PlanningToolboxOptions = Omit<VaultClientOptions, 'profile'>;

export class McpPlanningToolbox implements PlanningToolbox {
  private constructor(private readonly client: VaultClient) {}

  static async connect(
    options: PlanningToolboxOptions,
  ): Promise<McpPlanningToolbox> {
    try {
      return new McpPlanningToolbox(
        await VaultClient.connect({ ...options, profile: 'planning' }),
      );
    } catch (err) {
      throw new UnavailableError('vault', (err as Error).message, {
        cause: err,
      });
    }
  }

  async listTools(): Promise<ToolDefinition[]> {
    const tools = await this.client.listTools();
    return tools.map((tool) => ({
      name: tool.name,
      description: tool.description ?? '',
      inputSchema: tool.inputSchema as Record<string, unknown>,
      readOnly: tool.annotations?.readOnlyHint === true,
    }));
  }

  callTool(
    name: string,
    args: Record<string, unknown>,
  ): Promise<RawToolResult> {
    return this.client.callRaw(name, args);
  }

  close(): Promise<void> {
    return this.client.close();
  }
}
