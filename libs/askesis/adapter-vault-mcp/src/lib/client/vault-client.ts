import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import {
  getDefaultEnvironment,
  StdioClientTransport,
} from '@modelcontextprotocol/sdk/client/stdio.js';
import type { z } from 'zod';

export interface VaultClientOptions {
  serverBin: string;
  vault?: string;
  profile?: string;
  node?: string;
}

export class VaultToolError extends Error {
  constructor(
    readonly tool: string,
    message: string,
  ) {
    super(`${tool}: ${message}`);
    this.name = 'VaultToolError';
  }
}

export class VaultContractError extends Error {
  constructor(
    readonly tool: string,
    message: string,
  ) {
    super(`${tool}: unexpected response from the vault server: ${message}`);
    this.name = 'VaultContractError';
  }
}

export function vaultOptionsFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): VaultClientOptions {
  const serverBin = env['DOCS_MCP_BIN'];
  if (!serverBin) {
    throw new Error(
      'DOCS_MCP_BIN is not set: point it at apps/vault-mcp-server/dist/main.js',
    );
  }
  return { serverBin, vault: env['DOCS_MCP_VAULT'] || undefined };
}

export function serverArgs(options: VaultClientOptions): string[] {
  const args = [options.serverBin, 'serve', '--local-agent'];
  if (options.profile) args.push('--profile', options.profile);
  if (options.vault) args.push('--vault', options.vault);
  return args;
}

export class VaultClient {
  private constructor(
    private readonly client: Client,
    private readonly stderr: () => string,
  ) {}

  static async connect(options: VaultClientOptions): Promise<VaultClient> {
    const args = serverArgs(options);

    const env = getDefaultEnvironment();
    const fallbackVault = process.env['DOCS_MCP_VAULT'];
    if (fallbackVault) env['DOCS_MCP_VAULT'] = fallbackVault;

    const transport = new StdioClientTransport({
      command: options.node ?? process.execPath,
      args,
      env,
      stderr: 'pipe',
    });
    let stderr = '';
    transport.stderr?.on('data', (chunk: Buffer) => {
      stderr = (stderr + chunk.toString()).slice(-4000);
    });

    const client = new Client({ name: 'ai-coach', version: '0.0.1' });
    try {
      await client.connect(transport);
    } catch (err) {
      await transport.close().catch(() => undefined);
      const detail = stderr.trim() ? `\n${stderr.trim()}` : '';
      throw new Error(
        `Could not start the vault server: ${(err as Error).message}${detail}`,
        { cause: err },
      );
    }
    return new VaultClient(client, () => stderr);
  }

  async close(): Promise<void> {
    await this.client.close();
  }

  serverLog(): string {
    return this.stderr();
  }

  async listTools() {
    const result = await this.client.listTools();
    return result.tools;
  }

  async callRaw(
    tool: string,
    args: Record<string, unknown>,
  ): Promise<{ isError: boolean; text: string }> {
    const result = await this.client.callTool({
      name: tool,
      arguments: args,
    });
    const content = result.content as { type: string; text?: string }[];
    const text =
      content.find((c) => c.type === 'text')?.text ??
      (result.isError ? 'failed without a message' : '');
    return {
      isError: result.isError === true,
      text,
    };
  }

  async call<T>(tool: string, args: object, schema: z.ZodType<T>): Promise<T> {
    const result = await this.client.callTool({
      name: tool,
      arguments: args as Record<string, unknown>,
    });
    const content = result.content as { type: string; text?: string }[];
    const text = content.find((c) => c.type === 'text')?.text;
    if (result.isError) {
      throw new VaultToolError(tool, text ?? 'failed without a message');
    }
    if (text === undefined)
      throw new VaultContractError(tool, 'no text content');

    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new VaultContractError(tool, `not JSON: ${text.slice(0, 200)}`);
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      throw new VaultContractError(tool, parsed.error.message);
    }
    return parsed.data;
  }
}
