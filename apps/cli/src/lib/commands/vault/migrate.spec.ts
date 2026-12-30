import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../../cli.js';
import type { Terminal } from '../../terminal/index.js';

function fakeTerminal(answers: string[]): {
  term: Terminal;
  output: () => string;
} {
  const lines: string[] = [];
  let idx = 0;
  return {
    term: {
      print: (line = '') => lines.push(line),
      ask: async (prompt: string) => {
        lines.push(prompt);
        return answers[idx++] ?? null;
      },
    },
    output: () => lines.join('\n'),
  };
}

describe('askesis migrate-vault', () => {
  let vaultDir: string;

  beforeEach(async () => {
    vaultDir = await mkdtemp(join(tmpdir(), 'askesis-migrate-cli-'));
    await mkdir(join(vaultDir, 'Coach', 'sessions'), { recursive: true });
    await mkdir(join(vaultDir, '3.Resources', 'Concepts'), { recursive: true });
    await writeFile(
      join(vaultDir, 'Coach', 'sessions', 's-1.md'),
      '---\nsession_id: s-1\n---\n',
    );
    await writeFile(join(vaultDir, 'Coach', 'graph.json'), '{"nodes":[]}');
    await writeFile(
      join(vaultDir, '.ai-coach.json'),
      '{"privacy":"standard"}\n',
    );
    await writeFile(
      join(vaultDir, '3.Resources', 'Concepts', 'Idea.md'),
      '---\ncoach_id: c-1\ntype: concept\n---\n# Idea\n',
    );
  });

  afterEach(async () => {
    await rm(vaultDir, { recursive: true, force: true });
  });

  it('previews changes, makes zero writes if declined, migrates when confirmed, and is idempotent', async () => {
    const declined = fakeTerminal(['n']);
    const codeDeclined = await run(['migrate-vault', vaultDir], {
      term: declined.term,
      cwd: vaultDir,
      env: {},
    });
    expect(codeDeclined).toBe(0);
    expect(declined.output()).toContain(
      'Coach/sessions/s-1.md -> Askesis/sessions/s-1.md',
    );
    expect(declined.output()).toContain(
      '3.Resources/Concepts/Idea.md (coach_id -> askesis_id)',
    );
    expect(declined.output()).toContain('Migration cancelled');
    expect(existsSync(join(vaultDir, 'Coach', 'sessions', 's-1.md'))).toBe(
      true,
    );
    expect(existsSync(join(vaultDir, 'Askesis', 'sessions', 's-1.md'))).toBe(
      false,
    );

    const confirmed = fakeTerminal(['y']);
    const codeConfirmed = await run(['migrate-vault', vaultDir], {
      term: confirmed.term,
      cwd: vaultDir,
      env: {},
    });
    expect(codeConfirmed).toBe(0);
    expect(confirmed.output()).toContain('Migrated');
    expect(existsSync(join(vaultDir, 'Coach'))).toBe(false);
    expect(existsSync(join(vaultDir, 'Askesis', 'sessions', 's-1.md'))).toBe(
      true,
    );
    expect(existsSync(join(vaultDir, 'Askesis', 'graph.json'))).toBe(true);
    expect(existsSync(join(vaultDir, '.askesis.json'))).toBe(true);
    expect(existsSync(join(vaultDir, '.ai-coach.json'))).toBe(false);
    const note = await readFile(
      join(vaultDir, '3.Resources', 'Concepts', 'Idea.md'),
      'utf8',
    );
    expect(note).toContain('askesis_id: c-1');

    const second = fakeTerminal([]);
    const codeSecond = await run(['migrate-vault', vaultDir], {
      term: second.term,
      cwd: vaultDir,
      env: {},
    });
    expect(codeSecond).toBe(0);
    expect(second.output()).toContain('already migrated');
  });
});
