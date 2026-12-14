import {
  UnavailableError,
  type AgentToolbox,
  type RawToolResult,
  type ToolDefinition,
} from '@ai-coach/application';
import {
  VaultClient,
  type VaultClientOptions,
} from '../client/vault-client.js';

export interface AgentToolboxOptions extends Omit<
  VaultClientOptions,
  'profile'
> {
  profile: string;
}

export class McpAgentToolbox implements AgentToolbox {
  private constructor(private readonly client: VaultClient) {}

  static async connect(options: AgentToolboxOptions): Promise<McpAgentToolbox> {
    try {
      return new McpAgentToolbox(
        await VaultClient.connect({ ...options, profile: options.profile }),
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
