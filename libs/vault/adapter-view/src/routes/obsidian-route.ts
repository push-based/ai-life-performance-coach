import { execFile, spawn } from 'node:child_process';
import { posix } from 'node:path';
import type { RouteContext } from '../http-helpers.js';

export interface OpenObsidianResult {
  ok: boolean;
  error?: string;
}

export type ObsidianUriLauncher = (uri: string) => Promise<OpenObsidianResult>;

export function buildObsidianOpenUri(vaultRoot: string, note: string): string {
  const vaultName = posix.basename(vaultRoot.split('\\').join('/'));
  return `obsidian://open?vault=${encodeURIComponent(vaultName)}&file=${encodeURIComponent(note)}`;
}

function queryLinuxObsidianHandler(): Promise<string> {
  return new Promise((resolve) => {
    execFile(
      'xdg-mime',
      ['query', 'default', 'x-scheme-handler/obsidian'],
      { timeout: 3000 },
      (err, stdout) => {
        if (err) return resolve('');
        resolve(stdout.trim());
      },
    );
  });
}

function spawnDetached(
  command: string,
  args: string[],
): Promise<OpenObsidianResult> {
  return new Promise((resolve) => {
    const child = spawn(command, args, { detached: true, stdio: 'ignore' });
    let settled = false;
    child.once('error', (err) => {
      if (settled) return;
      settled = true;
      resolve({ ok: false, error: err.message });
    });
    child.once('spawn', () => {
      if (settled) return;
      settled = true;
      child.unref();
      resolve({ ok: true });
    });
  });
}

export async function launchObsidianUri(
  uri: string,
): Promise<OpenObsidianResult> {
  if (process.platform === 'linux') {
    const handler = await queryLinuxObsidianHandler();
    if (!handler) {
      return {
        ok: false,
        error:
          'No obsidian:// protocol handler is registered on Linux (x-scheme-handler/obsidian).',
      };
    }
    return spawnDetached('xdg-open', [uri]);
  }
  if (process.platform === 'darwin') {
    return spawnDetached('open', [uri]);
  }
  if (process.platform === 'win32') {
    return spawnDetached('cmd', ['/c', 'start', '', uri]);
  }
  return {
    ok: false,
    error: `Unsupported platform for launching obsidian:// URIs: ${process.platform}`,
  };
}

export async function handleObsidianWriteRoute(
  ctx: RouteContext,
  body: Record<string, unknown>,
): Promise<boolean> {
  if (ctx.path !== '/api/open-obsidian') return false;
  const note = typeof body.note === 'string' ? body.note.trim() : '';
  if (!note || /[\0\r\n]/.test(note)) {
    ctx.json(400, { error: 'note path is required' });
    return true;
  }
  const uri = buildObsidianOpenUri(ctx.vault.root, note);
  const result = await ctx.openObsidian(uri);
  ctx.json(200, {
    opened: result.ok,
    uri,
    ...(result.error ? { error: result.error } : {}),
  });
  return true;
}
