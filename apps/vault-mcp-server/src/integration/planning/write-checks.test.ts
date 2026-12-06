import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { composeVault } from '../../compose.js';
import { createVaultTools } from '../../mcp/registry.js';

let dir: string;

const PROJECT = '1.Projects/Meetup/Meetup.md';
const BEFORE =
  '---\nstatus: in-progress\ndeadline: 2026-12-20\n---\n# Meetup\n\n- [ ] Book the venue #M\n';

function put(rel: string, content: string): void {
  const abs = join(dir, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content);
}

function tool(name: string) {
  return createVaultTools(composeVault(dir)).find((t) => t.name === name)!;
}

const text = (r: { content: { type: string; text?: string }[] }) =>
  r.content.map((c) => c.text ?? '').join('\n');

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'write-checks-'));
  put(PROJECT, BEFORE);
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('checking planning writes', () => {
  it('marks a preview loudly as not written', async () => {
    const r = await tool('add_tasks').handler({
      note: PROJECT,
      tasks: [{ text: 'Buy name badges', size: 'S', scheduled: '2026-12-10' }],
    });
    expect(r.isError).toBeFalsy();
    const body = JSON.parse(text(r));
    expect(body.executed).toBe(false);
    expect(body.notice).toMatch(/^PREVIEW ONLY: nothing was written/);
    expect(readFileSync(join(dir, PROJECT), 'utf8')).toBe(BEFORE);
  });

  it('refuses a goal whose text breaks the task format', async () => {
    put(
      'Plans/Monthly/2026-12.md',
      '## Goals\n\n- [ ] Meetup delivered [[Meetup]] ^meetup-delivered\n',
    );
    const goal = {
      period: '2026-W50',
      goals: [
        {
          text: 'Speakers confirmed ⏳ someday',
          link: 'Meetup',
          parent: '2026-12#^meetup-delivered',
        },
      ],
    };
    const r = await tool('plan_period').handler(goal);
    expect(r.isError).toBe(true);
    expect(text(r)).toContain(
      'Plans/Weekly/2026-W50.md line 5: the task has a scheduled date "someday" that is not a real YYYY-MM-DD day',
    );
    const done = await tool('plan_period').handler({ ...goal, execute: true });
    expect(done.isError).toBe(true);
    expect(existsSync(join(dir, 'Plans/Weekly/2026-W50.md'))).toBe(false);
  });

  it('leaves broken lines the write does not touch alone', async () => {
    const old = `${BEFORE}- [ ] Old idea ⏳ someday\n`;
    put(PROJECT, old);
    const r = await tool('add_tasks').handler({
      note: PROJECT,
      tasks: [{ text: 'Buy name badges', size: 'S' }],
    });
    expect(r.isError).toBeFalsy();
  });
});
