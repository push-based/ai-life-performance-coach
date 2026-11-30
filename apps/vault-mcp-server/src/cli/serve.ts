import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createRequire } from 'node:module';
import {
  resolveVaultForProcess,
  type ProcessVaultOptions,
} from '@ai-coach/vault-adapter-fs';
import { composeVault } from '../compose.js';
import { createVaultServer } from '../mcp/server.js';

export async function serveVault(opts: ProcessVaultOptions): Promise<void> {
  const { root, source } = resolveVaultForProcess(opts);

  const { version } = createRequire(import.meta.url)('../../package.json') as {
    version: string;
  };
  const pkg = { name: 'ai-coach', version };

  console.error(`[coach-vault-mcp] Vault: ${root} (from ${source})`);
  const server = createVaultServer({ vault: composeVault(root), pkg });
  await server.connect(new StdioServerTransport());
  console.error(`coach-vault-mcp server started (${pkg.name} v${pkg.version})`);
}
