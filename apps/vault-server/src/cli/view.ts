import type { CliIo } from '../main.js';
import { composeVault } from '../compose.js';
import {
  createVaultViewServer,
  listenOnLoopback,
} from '@ai-coach/vault-adapter-view';
import { GRAPH_FILE } from '@ai-coach/vault-application';
import { parseViewFlags } from './flags.js';
import { resolveVaultForProcess } from './resolve.js';

export async function run(args: string[], io: CliIo): Promise<number> {
  const flags = parseViewFlags(args);
  if (!flags.hasVault) {
    console.error('coach-vault view: --vault is required');
    return 2;
  }
  const port = flags.port !== undefined ? Number(flags.port) : 4747;
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    console.error(
      `coach-vault view: --port must be a port number, got ${String(flags.port)}`,
    );
    return 2;
  }
  const { root } = resolveVaultForProcess({
    cwd: io.cwd,
    argv: args,
    env: process.env,
  });
  const url = await listenOnLoopback(
    createVaultViewServer(composeVault(root)),
    port,
  );
  console.error(`[coach-vault-view] Vault: ${root}`);
  console.error(
    `[coach-vault-view] Graph: ${GRAPH_FILE}, regenerated on every load`,
  );
  console.log(url);
  await new Promise<never>(() => undefined);
  return 0;
}
