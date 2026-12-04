import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  parseVaultFlags,
  parseViewFlags,
  workspaceRootsAbove,
} from './process-root.js';

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'vault-process-root-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('process vault flags and workspace root detection', () => {
  it('reads --vault in both spellings and --vault-config', () => {
    expect(parseVaultFlags(['--vault', '/v'])).toEqual({
      vault: '/v',
      vaultConfig: undefined,
    });
    expect(parseVaultFlags(['--vault=/v', '--vault-config=/c.json'])).toEqual({
      vault: '/v',
      vaultConfig: '/c.json',
    });
    expect(parseVaultFlags(['--vault']).vault).toBeUndefined();
    expect(parseVaultFlags(['--vault', '--port=5000'])).toEqual({
      vault: undefined,
      vaultConfig: undefined,
    });
    expect(parseVaultFlags(['--vault', '--vault-config=/c.json'])).toEqual({
      vault: undefined,
      vaultConfig: '/c.json',
    });
  });

  it('parses view flags with --vault presence and --port', () => {
    expect(parseViewFlags(['--port=5000'])).toEqual({
      hasVault: false,
      vault: undefined,
      vaultConfig: undefined,
      port: '5000',
    });
    expect(parseViewFlags(['--vault', '--port=5000'])).toEqual({
      hasVault: true,
      vault: undefined,
      vaultConfig: undefined,
      port: '5000',
    });
    expect(parseViewFlags(['--vault=/v', '--port', '4848'])).toEqual({
      hasVault: true,
      vault: '/v',
      vaultConfig: undefined,
      port: '4848',
    });
  });

  it('finds every reasonry and docs-mcp workspace from cwd upward', () => {
    writeFileSync(join(dir, 'docs-mcp.config.json'), '{}');
    mkdirSync(join(dir, 'a', 'b'), { recursive: true });
    expect(workspaceRootsAbove(join(dir, 'a', 'b'))).toContain(dir);

    const reasonryDir = join(dir, 'r');
    mkdirSync(join(reasonryDir, 'nested'), { recursive: true });
    writeFileSync(join(reasonryDir, 'reasonry.config.json'), '{}');
    expect(workspaceRootsAbove(join(reasonryDir, 'nested'))).toContain(
      reasonryDir,
    );

    const embeddedDir = join(dir, 'repo', 'reasonry');
    mkdirSync(embeddedDir, { recursive: true });
    writeFileSync(join(embeddedDir, 'reasonry.config.json'), '{}');
    expect(workspaceRootsAbove(join(dir, 'repo'))).toContain(embeddedDir);
  });
});
