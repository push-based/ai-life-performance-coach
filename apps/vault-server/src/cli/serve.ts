import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createRequire } from 'node:module';
import { composeVault } from '../compose.js';
import { createVaultServer } from '../mcp/server.js';
import { resolveVaultForProcess, type ServeVaultOptions } from './resolve.js';

export async function serveVault(opts: ServeVaultOptions): Promise<void> {
  const { root, source } = resolveVaultForProcess(opts);

  const { version } = createRequire(import.meta.url)('../../package.json') as {
    version: string;
  };
  const pkg = { name: 'ai-coach', version };

  console.error(`[coach-vault] Vault: ${root} (from ${source})`);
  const server = createVaultServer({ vault: composeVault(root), pkg });
  await server.connect(new StdioServerTransport());
  console.error(`coach-vault server started (${pkg.name} v${pkg.version})`);
}
