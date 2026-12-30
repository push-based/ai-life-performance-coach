import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrateCommand } from '../../cli/migrate.js';
import { REFUSED_EXIT_CODE, serveVault } from '../../cli/serve.js';

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'askesis-vault-migrate-'));
  mkdirSync(join(dir, 'Coach', 'sessions'), { recursive: true });
  mkdirSync(join(dir, '3.Resources', 'Concepts'), { recursive: true });
  writeFileSync(
    join(dir, 'Coach', 'sessions', 's-1.md'),
    '---\nsession_id: s-1\n---\n',
  );
  writeFileSync(join(dir, 'Coach', 'graph.json'), '{"nodes":[]}');
  writeFileSync(
    join(dir, '3.Resources', 'Concepts', 'Idea.md'),
    '---\ncoach_id: c-1\ntype: concept\n---\n# Idea\n',
  );
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('vault-mcp-server unmigrated vault guard and migrate CLI', () => {
  it('refuses to serve an unmigrated Coach/ vault and prints askesis migrate-vault guidance', async () => {
    const errors: string[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...args) => {
      errors.push(args.join(' '));
    });
    try {
      const code = await serveVault({
        cwd: dir,
        argv: ['--vault', dir],
        env: {},
      });
      expect(code).toBe(REFUSED_EXIT_CODE);
      expect(errors.join('\n')).toContain('askesis migrate-vault');
      expect(existsSync(join(dir, 'Askesis'))).toBe(false);
    } finally {
      spy.mockRestore();
    }
  });

  it('previews without mutating disk and migrates on --execute', async () => {
    const logs: string[] = [];
    const spy = vi.spyOn(console, 'log').mockImplementation((...args) => {
      logs.push(args.join(' '));
    });
    try {
      const previewCode = await migrateCommand({
        cwd: dir,
        argv: ['--vault', dir, '--json'],
        env: {},
      });
      expect(previewCode).toBe(0);
      const preview = JSON.parse(logs.at(-1)!);
      expect(preview.executed).toBe(false);
      expect(preview.moves).toHaveLength(2);
      expect(preview.frontmatterUpdates).toHaveLength(1);
      expect(existsSync(join(dir, 'Coach', 'sessions', 's-1.md'))).toBe(true);

      const execCode = await migrateCommand({
        cwd: dir,
        argv: ['--vault', dir, '--execute', '--json'],
        env: {},
      });
      expect(execCode).toBe(0);
      const applied = JSON.parse(logs.at(-1)!);
      expect(applied.executed).toBe(true);
      expect(existsSync(join(dir, 'Coach'))).toBe(false);
      expect(existsSync(join(dir, 'Askesis', 'sessions', 's-1.md'))).toBe(true);
      expect(
        readFileSync(join(dir, '3.Resources', 'Concepts', 'Idea.md'), 'utf8'),
      ).toContain('askesis_id: c-1');
    } finally {
      spy.mockRestore();
    }
  });
});
