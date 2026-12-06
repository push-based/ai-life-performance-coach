import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { composeVault } from '../../compose.js';
import { main } from '../../main.js';
import { createVaultTools } from '../../mcp/registry.js';

let dir: string;
let errors: string[];
let logs: string[];

function put(rel: string, content: string): void {
  const abs = join(dir, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content);
}

const run = (...argv: string[]) => main(argv, { cwd: dir });

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'vault-privacy-'));
  put('0.Inbox/Idea.md', '# Idea\n');
  errors = [];
  logs = [];
  vi.spyOn(console, 'error').mockImplementation((m: string) => {
    errors.push(String(m));
  });
  vi.spyOn(console, 'log').mockImplementation((m: string) => {
    logs.push(String(m));
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

describe('serving a private vault', () => {
  it('refuses an agent that is not marked local', async () => {
    put('.ai-coach.json', '{"privacy":"private"}');
    expect(await run('serve', '--vault', dir)).toBe(3);
    expect(errors.join('\n')).toContain('this vault is private');
  });

  it('refuses every agent when the setting is broken', async () => {
    put('.ai-coach.json', '{"privacy":"secret"}');
    expect(await run('serve', '--vault', dir, '--local-agent')).toBe(3);
    expect(errors.join('\n')).toContain('Fix or remove it');
  });
});

describe('the privacy command', () => {
  it('shows standard for a vault without a setting', async () => {
    expect(await run('privacy', '--vault', dir)).toBe(0);
    expect(logs.join('\n')).toContain('standard (no .ai-coach.json');
  });

  it('sets and shows the mode', async () => {
    expect(await run('privacy', 'private', '--vault', dir)).toBe(0);
    expect(
      JSON.parse(readFileSync(join(dir, '.ai-coach.json'), 'utf8')),
    ).toEqual({
      privacy: 'private',
    });
    expect(await run('privacy', '--vault', dir)).toBe(0);
    expect(logs.at(-1)).toMatch(/: private$/);
    expect(await run('privacy', 'standard', '--vault', dir)).toBe(0);
    expect(logs.at(-1)).toContain('privacy set to standard');
  });

  it('rejects an unknown mode and leaves the vault alone', async () => {
    expect(await run('privacy', 'secret', '--vault', dir)).toBe(2);
    expect(errors.join('\n')).toContain('use standard or private');
    expect(() => readFileSync(join(dir, '.ai-coach.json'))).toThrow();
  });
});

describe('vault tools and the privacy setting', () => {
  it('cannot read or file the setting as a note', async () => {
    put('.ai-coach.json', '{"privacy":"private"}');
    const tools = createVaultTools(composeVault(dir));
    const tool = (name: string) => tools.find((t) => t.name === name)!;
    const read = await tool('read_note').handler({ path: '.ai-coach.json' });
    expect(read.isError).toBe(true);
    const moved = await tool('file_note').handler({
      path: '.ai-coach.json',
      to: '0.Inbox',
      execute: true,
    });
    expect(moved.isError).toBe(true);
    expect(readFileSync(join(dir, '.ai-coach.json'), 'utf8')).toBe(
      '{"privacy":"private"}',
    );
  });
});
