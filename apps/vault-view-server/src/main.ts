#!/usr/bin/env node
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  createFsNoteStore,
  parseViewFlags,
  resolveVaultForProcess,
} from '@askesis/vault-adapter-fs';
import {
  createVaultViewServer,
  listenOnLoopback,
} from '@askesis/vault-adapter-view';
import { detectUnmigratedVault, GRAPH_FILE } from '@askesis/vault-application';
import { composeVault } from './compose.js';

export interface CliIo {
  cwd: string;
}

export const USAGE = [
  'usage: askesis-vault-view --vault [<path>] [--vault-config=<path>] [--port=<n>]',
  '',
  '  Serve the vault graph, plans, climb and raw pages on 127.0.0.1 (default port 4747).',
].join('\n');

export async function main(
  argv: string[],
  io: CliIo = { cwd: process.cwd() },
): Promise<number> {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.error(USAGE);
    return 0;
  }
  const flags = parseViewFlags(argv);
  if (!flags.hasVault) {
    console.error('askesis-vault-view: --vault is required');
    console.error(USAGE);
    return 2;
  }
  const port = flags.port !== undefined ? Number(flags.port) : 4747;
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    console.error(
      `askesis-vault-view: --port must be a port number, got ${String(flags.port)}`,
    );
    return 2;
  }
  const { root } = resolveVaultForProcess({
    cwd: io.cwd,
    argv,
    env: process.env,
  });
  const unmigrated = await detectUnmigratedVault(createFsNoteStore(root));
  if (unmigrated) {
    console.error(`[askesis-vault-view] ${unmigrated.message}`);
    return 3;
  }
  const url = await listenOnLoopback(
    createVaultViewServer(composeVault(root)),
    port,
  );
  console.error(`[askesis-vault-view] Vault: ${root}`);
  console.error(
    `[askesis-vault-view] Graph: ${GRAPH_FILE}, regenerated on every load`,
  );
  console.log(url);
  await new Promise<never>(() => undefined);
  return 0;
}

const invoked =
  process.argv[1] &&
  realpathSync(process.argv[1]) ===
    realpathSync(fileURLToPath(import.meta.url));
if (invoked) {
  const code = await main(process.argv.slice(2));
  if (code !== 0) process.exitCode = code;
}
