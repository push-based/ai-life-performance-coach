import { composeVault as createVault } from './compose.js';
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { request } from 'node:http';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { type Vault, shortLabel, GRAPH_FILE } from '@askesis/vault-application';
import {
  createVaultViewServer,
  listenOnLoopback,
} from '@askesis/vault-adapter-view';

let dir: string;
let vault: Vault;
let server: Server;
let base: string;

function put(rel: string, content: string): void {
  const abs = join(dir, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content);
}

function get(
  path: string,
  method = 'GET',
  headers: Record<string, string> = {},
  payload?: string,
): Promise<{
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
}> {
  return new Promise((resolve, reject) => {
    const req = request(new URL(path, base), { method, headers }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () =>
        resolve({ status: res.statusCode!, headers: res.headers, body }),
      );
    });
    req.on('error', reject);
    req.end(payload);
  });
}
const TOKEN = 'test-token';
const post = (
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
) =>
  get(
    path,
    'POST',
    { 'content-type': 'application/json', 'x-vault-token': TOKEN, ...headers },
    JSON.stringify(body),
  );

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'vault-view-'));
  put('3.Resources/TS/Event loop.md', 'Private body line. [[Promises]]\n');
  put('3.Resources/TS/Promises.md', 'Promises.\n');
  put('4.Archive/old notes/Old.md', 'Old.\n');
  vault = createVault(dir);
  await vault.recordSession(
    {
      tier: 1,
      items: [
        {
          note: '3.Resources/TS/Event loop.md',
          challenge: 'c',
          answer: 'a',
          verdict: 'pass',
          next_review: '2026-11-01',
        },
      ],
    },
    true,
  );
  server = createVaultViewServer(vault, { token: TOKEN });
  base = await listenOnLoopback(server, 0);
});
afterEach(async () => {
  await new Promise((r) => server.close(r));
  rmSync(dir, { recursive: true, force: true });
});

describe('vault view server', () => {
  it('listens on loopback only', () => {
    expect(base).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/);
    expect((server.address() as { address: string }).address).toBe('127.0.0.1');
  });

  it('serves the page and its script with a CSP that forbids anything off the machine', async () => {
    const page = await get('/');
    expect(page.status).toBe(200);
    expect(page.body).toContain('<vault-root></vault-root>');
    expect(page.body).toContain(`<meta name="vault-token" content="${TOKEN}">`);
    expect(page.headers['content-security-policy']).toMatch(
      /default-src 'none'; script-src 'self';.*connect-src 'self'/,
    );
    expect(page.headers['referrer-policy']).toBe('no-referrer');
    const script = await get('/main.js');
    expect(script.status).toBe(200);
    expect(script.headers['content-type']).toMatch(/javascript/);
  });

  it('serves the Angular shell at /app with the write token and strict CSP', async () => {
    const page = await get('/app');
    expect(page.status).toBe(200);
    expect(page.body).toContain(`<meta name="vault-token" content="${TOKEN}">`);
    expect(page.body).toContain('<vault-root></vault-root>');
    expect(page.headers['content-security-policy']).toMatch(
      /default-src 'none'; script-src 'self';.*connect-src 'self'/,
    );
    const main = await get('/app/main.js');
    expect(main.status).toBe(200);
    expect(main.headers['content-type']).toMatch(/javascript/);
    const styles = await get('/app/styles.css');
    expect(styles.status).toBe(200);
    expect(styles.headers['content-type']).toMatch(/text\/css/);
    expect((await get('/app/../package.json')).status).toBe(404);
  });

  it('serves the graph with PARA buckets and mastery, written to Askesis/graph.json, and no note body', async () => {
    const res = await get('/graph.json');
    expect(res.status).toBe(200);
    const graph = JSON.parse(res.body);
    expect(graph.vaultName).toMatch(/^vault-view-/);
    expect(
      graph.nodes.map((n: { id: string; bucket: string; mastery: string }) => [
        n.id,
        n.bucket,
        n.mastery,
      ]),
    ).toEqual([
      ['3.Resources/TS/Event loop.md', 'resources', 'tier1_passed'],
      ['3.Resources/TS/Promises.md', 'resources', 'unsparred'],
      ['4.Archive/old notes/Old.md', 'archive', 'unsparred'],
    ]);
    expect(graph.edges).toEqual([
      {
        source: '3.Resources/TS/Event loop.md',
        target: '3.Resources/TS/Promises.md',
        kind: 'wikilink',
      },
    ]);
    expect(res.body).not.toContain('Private body line');
    expect(
      JSON.parse(readFileSync(join(dir, GRAPH_FILE), 'utf-8')).nodes,
    ).toHaveLength(3);
    expect(existsSync(join(dir, `${GRAPH_FILE}.tmp`))).toBe(false);
  });

  it('answers nothing else: no notes, no sessions, no traversal, no writes', async () => {
    for (const path of [
      '/3.Resources/TS/Event%20loop.md',
      '/Askesis/graph.json',
      '/Askesis/sessions/',
      '/..%2f..%2fetc%2fpasswd',
      '/graph.json/../vault-view.js.map',
      '/favicon.ico',
    ]) {
      expect((await get(path)).status, path).toBe(404);
    }
    expect((await get('/graph.json', 'POST')).status).toBe(405);
  });

  it("serves one page of a book's chapter, with the user's marks, and no other note body", async () => {
    const ch = '3.Resources/0.Raw/Books/A/B/chapters/01 One.md';
    put(
      ch,
      '---\ntitle: "Chapter 1: One"\nraw_role: "chapter"\npages: "4-5"\n---\n# One\n\n## Page 4\n\n> [!summary]\n> Mine.\n\nThe **author\'s** ==text==.\n\n## Page 5\n\nNext page.\n',
    );
    const q = (note: string, page: number | string) =>
      get(`/page.json?note=${encodeURIComponent(note)}&page=${page}`);
    const res = await q(ch, 4);
    expect(res.status).toBe(200);
    expect(res.headers['content-security-policy']).toMatch(
      /default-src 'none'/,
    );
    expect(JSON.parse(res.body)).toEqual({
      note: ch,
      title: 'Chapter 1: One',
      page: 4,
      text: "> [!summary]\n> Mine.\n\nThe **author's** ==text==.",
      chapterSummary: null,
    });
    for (const [note, page] of [
      [ch, 6],
      [ch, 'x'],
      [ch, 0],
      ['3.Resources/TS/Event loop.md', 1],
      ['../../etc/passwd', 1],
      ['Askesis/graph.json', 1],
    ] as const) {
      expect((await q(note, page)).status, `${note} ${page}`).toBe(404);
    }
    expect((await get('/page.json')).status).toBe(404);
  });

  it('serves any note in the graph read-only, without its frontmatter, and nothing outside it', async () => {
    put(
      '3.Resources/Concepts/Idea.md',
      '---\naskesis_id: "c-1"\ntype: "concept"\n---\n# Idea\n\nMy **own** words.\n',
    );
    const q = (note: string) =>
      get(`/note.json?note=${encodeURIComponent(note)}`);
    const own = await q('3.Resources/TS/Event loop.md');
    expect(own.status).toBe(200);
    expect(own.headers['content-security-policy']).toMatch(
      /default-src 'none'/,
    );
    expect(JSON.parse(own.body)).toEqual({
      note: '3.Resources/TS/Event loop.md',
      title: 'Event loop',
      text: 'Private body line. [[Promises]]\n',
    });
    expect(
      JSON.parse((await q('3.Resources/Concepts/Idea.md')).body).text,
    ).toBe('# Idea\n\nMy **own** words.\n');
    const session = `Askesis/sessions/${readdirSync(join(dir, 'Askesis/sessions'))[0]}`;
    for (const note of [
      session,
      'Askesis/graph.json',
      '../../etc/passwd',
      '3.Resources/TS/Missing.md',
      '3.Resources/TS',
      '',
    ]) {
      expect((await q(note)).status, note).toBe(404);
    }
    expect((await get('/note.json', 'POST')).status).toBe(405);
  });

  it('expands tasks query blocks when serving a daily plan via /note.json', async () => {
    put(
      '1.Projects/Expo/Workstreams/Talks.md',
      '- [ ] Send speaker slides #S ⏳ 2026-11-26\n',
    );
    put('2.Areas/Work.md', '- [ ] Check laptop repair #S ⏳ 2026-11-24\n');
    put(
      'Plans/Daily/2026/11-November/2026-11-26.md',
      [
        '# 2026-11-26',
        '',
        '## Projects',
        '',
        '```tasks',
        'not done',
        'scheduled on or before 2026-11-26',
        'path regex matches /^1\\.Projects\\//',
        'group by folder',
        'group by filename',
        '```',
        '',
        '## Areas',
        '',
        '```tasks',
        'not done',
        'scheduled on or before 2026-11-26',
        'path regex matches /^2\\.Areas\\//',
        'group by filename',
        '```',
      ].join('\n'),
    );
    const res = await get(
      `/note.json?note=${encodeURIComponent('Plans/Daily/2026/11-November/2026-11-26.md')}`,
    );
    expect(res.status).toBe(200);
    const text = JSON.parse(res.body).text as string;
    expect(text).not.toContain('```tasks');
    expect(text).toContain('Send speaker slides');
    expect(text).toContain('[[1.Projects/Expo/Workstreams/Talks|Talks]]');
    expect(text).toContain('Check laptop repair');
    expect(text).toContain('[[2.Areas/Work|Work]]');
  });

  describe('editing a chapter from the page', () => {
    const ch = '3.Resources/0.Raw/Books/A/B/chapters/01 One.md';
    const content =
      '---\ntitle: "Chapter 1: One"\nraw_role: "chapter"\npages: "4-5"\n---\n# One\n\n## Page 4\n\nKeep what resonates with you.\nCapture less.\n\n## Page 5\n\nNext page.\n';
    beforeEach(() => put(ch, content));
    const file = () => readFileSync(join(dir, ch), 'utf-8');

    it('embeds the write token in the page it serves', async () => {
      expect((await get('/')).body).toContain(
        `<meta name="vault-token" content="${TOKEN}">`,
      );
    });

    it('bolds and highlights a selected range, writing the chapter note', async () => {
      const base = 'Keep what resonates with you.\nCapture less.';
      const bold = await post('/api/mark', {
        note: ch,
        page: 4,
        start: 5,
        end: 28,
        mark: 'bold',
        base,
      });
      expect(bold.status).toBe(200);
      expect(JSON.parse(bold.body).text).toBe(
        'Keep **what resonates with you**.\nCapture less.',
      );
      const high = await post('/api/mark', {
        note: ch,
        page: 4,
        start: 12,
        end: 21,
        mark: 'highlight',
        base: 'Keep **what resonates with you**.\nCapture less.',
      });
      expect(JSON.parse(high.body).text).toBe(
        'Keep **what ==resonates== with you**.\nCapture less.',
      );
      expect(file()).toContain(
        '## Page 4\n\nKeep **what ==resonates== with you**.\nCapture less.\n\n## Page 5\n\nNext page.\n',
      );
    });

    it('refuses a stale page with the current text, so the editor can show it again', async () => {
      const r = await post('/api/mark', {
        note: ch,
        page: 4,
        start: 0,
        end: 4,
        mark: 'bold',
        base: 'something older',
      });
      expect(r.status).toBe(409);
      expect(JSON.parse(r.body).text).toBe(
        'Keep what resonates with you.\nCapture less.',
      );
      expect(file()).toBe(content);
    });

    it('sets, replaces and removes page and chapter summaries', async () => {
      expect(
        (await post('/api/summary', { note: ch, page: 4, text: 'Mine.' }))
          .status,
      ).toBe(200);
      expect(
        (
          await post('/api/summary', {
            note: ch,
            page: 4,
            text: 'Mine, better.',
          })
        ).status,
      ).toBe(200);
      expect(
        (
          await post('/api/summary', {
            note: ch,
            page: null,
            text: 'The chapter.',
          })
        ).status,
      ).toBe(200);
      expect(file()).toBe(
        content.replace(
          '# One\n\n## Page 4\n\n',
          '# One\n\n> [!summary]\n> The chapter.\n\n## Page 4\n\n> [!summary]\n> Mine, better.\n\n',
        ),
      );
      const page = JSON.parse(
        (await get(`/page.json?note=${encodeURIComponent(ch)}&page=4`)).body,
      );
      expect(page).toMatchObject({
        chapterSummary: 'The chapter.',
        text: '> [!summary]\n> Mine, better.\n\nKeep what resonates with you.\nCapture less.',
      });
      expect(
        (await post('/api/summary', { note: ch, page: 4, text: '' })).status,
      ).toBe(200);
      expect(
        (await post('/api/summary', { note: ch, page: null, text: '' })).status,
      ).toBe(200);
      expect(file()).toBe(content);
    });

    it('refuses writes without the token, from another origin, to another host, and to notes that are not chapters', async () => {
      const ok = {
        note: ch,
        page: 4,
        start: 0,
        end: 4,
        mark: 'bold',
        base: 'Keep what resonates with you.\nCapture less.',
      };
      expect(
        (await post('/api/mark', ok, { 'x-vault-token': 'wrong' })).status,
      ).toBe(403);
      expect(
        (
          await get(
            '/api/mark',
            'POST',
            { 'content-type': 'application/json' },
            JSON.stringify(ok),
          )
        ).status,
      ).toBe(403);
      expect(
        (await post('/api/mark', ok, { origin: 'http://evil.example' })).status,
      ).toBe(403);
      expect(
        (await post('/api/mark', ok, { host: 'evil.example' })).status,
      ).toBe(403);
      expect(
        (await get('/graph.json', 'GET', { host: 'rebound.example:4747' }))
          .status,
      ).toBe(403);
      expect(
        (await post('/api/mark', ok, { 'content-type': 'text/plain' })).status,
      ).toBe(415);
      expect(
        (await post('/api/mark', { ...ok, note: '3.Resources/TS/Promises.md' }))
          .status,
      ).toBe(404);
      expect(
        (
          await post('/api/summary', {
            note: '3.Resources/TS/Promises.md',
            page: null,
            text: 'x',
          })
        ).status,
      ).toBe(404);
      expect(file()).toBe(content);
      expect(
        readFileSync(join(dir, '3.Resources/TS/Promises.md'), 'utf-8'),
      ).toBe('Promises.\n');
    });
  });

  it('regenerates the graph on every load', async () => {
    expect(JSON.parse((await get('/graph.json')).body).nodes).toHaveLength(3);
    put('0.Inbox/New.md', 'new');
    expect(JSON.parse((await get('/graph.json')).body).nodes).toHaveLength(4);
  });
});

describe('graph labels and book folding', () => {
  const chapter = (title: string, section?: string) => ({
    title,
    rawRole: 'chapter' as const,
    frontmatter: section ? { section } : {},
  });

  it('shortens chapter titles to a number and their first words', () => {
    expect(
      shortLabel(
        chapter('Chapter 4: Capture—Keep What Matters (1 of 3)', '1 of 3'),
      ),
    ).toBe('4. Capture (1/3)');
    expect(
      shortLabel(chapter('Chapter 2: What Is a Note? (2 of 2)', '2 of 2')),
    ).toBe('2. What Is a Note? (2/2)');
    expect(shortLabel(chapter('Introduction: The Promise of Notes'))).toBe(
      'Introduction',
    );
    expect(
      shortLabel(
        chapter(
          'Chapter 9: The Essential Habits of Careful Readers (1 of 3)',
          '1 of 3',
        ),
      ),
    ).toBe('9. The Essential Habits of… (1/3)');
    expect(
      shortLabel({
        title: 'A note with a rather long title that keeps going',
        rawRole: null,
        frontmatter: {},
      }),
    ).toBe('A note with a rather long t…');
  });

  it('marks concept notes', async () => {
    put(
      '3.Resources/Concepts/Idea.md',
      '---\ntitle: "Idea"\ntype: "concept"\n---\n',
    );
    expect(
      (await vault.viewGraph()).nodes.find(
        (n) => n.id === '3.Resources/Concepts/Idea.md',
      ),
    ).toMatchObject({ concept: true, label: 'Idea' });
  });

  it('marks workstream notes with their status while keeping their PARA bucket', async () => {
    put('1.Projects/Expo/Expo.md', '# Expo\n');
    put(
      '1.Projects/Expo/Workstreams/Talks.md',
      '---\nstatus: draft\n---\n# Talks\n',
    );
    put(
      '1.Projects/Expo/Workstreams/Speakers.md',
      '---\nstatus: ready\n---\n# Speakers\n',
    );
    put(
      '1.Projects/Expo/Workstreams/Marketing/tasks.md',
      '---\nstatus: in-progress\n---\n# Marketing\n',
    );
    put('1.Projects/Expo/Workstreams/Marketing/Merch/Badges.md', '# Badges\n');
    put(
      '1.Projects/Expo/Workstreams/Venue.md',
      '---\nstatus: finished\n---\n# Venue\n',
    );
    put(
      '1.Projects/Expo/Workstreams/Sponsors.md',
      '---\nstatus: migrated\n---\n# Sponsors\n',
    );
    put('4.Archive/Old/Workstreams/Task.md', '# Task\n');
    const graph = await vault.viewGraph();
    const node = (id: string) => graph.nodes.find((n) => n.id === id)!;
    expect(node('1.Projects/Expo/Expo.md')).toMatchObject({
      bucket: 'projects',
      workstream: false,
      workstreamStatus: null,
    });
    expect(node('1.Projects/Expo/Workstreams/Talks.md')).toMatchObject({
      bucket: 'projects',
      workstream: true,
      workstreamStatus: 'draft',
    });
    expect(node('1.Projects/Expo/Workstreams/Speakers.md')).toMatchObject({
      bucket: 'projects',
      workstream: true,
      workstreamStatus: 'ready',
    });
    expect(
      node('1.Projects/Expo/Workstreams/Marketing/Merch/Badges.md'),
    ).toMatchObject({
      bucket: 'projects',
      workstream: true,
      workstreamStatus: 'in-progress',
    });
    expect(node('1.Projects/Expo/Workstreams/Venue.md')).toMatchObject({
      bucket: 'projects',
      workstream: true,
      workstreamStatus: 'finished',
    });
    expect(node('1.Projects/Expo/Workstreams/Sponsors.md')).toMatchObject({
      bucket: 'projects',
      workstream: true,
      workstreamStatus: 'migrated',
    });
    expect(node('4.Archive/Old/Workstreams/Task.md')).toMatchObject({
      bucket: 'archive',
      workstream: true,
      workstreamStatus: null,
    });
  });

  it("marks only a project's own note as the project", async () => {
    put('1.Projects/Expo/Expo.md', '# Expo\n');
    put('1.Projects/Expo/Talk Flow.md', '# Talk Flow\n');
    put('1.Projects/Expo/Workstreams/Talks.md', '# Talks\n');
    const graph = await vault.viewGraph();
    const node = (id: string) => graph.nodes.find((n) => n.id === id)!;
    expect(node('1.Projects/Expo/Expo.md')).toMatchObject({
      bucket: 'projects',
      project: true,
      workstream: false,
    });
    expect(node('1.Projects/Expo/Talk Flow.md')).toMatchObject({
      bucket: 'projects',
      project: false,
      workstream: false,
    });
    expect(node('1.Projects/Expo/Workstreams/Talks.md')).toMatchObject({
      bucket: 'projects',
      project: false,
      workstream: true,
    });
  });

  it('exposes habitCount for notes defining ## Habits and keeps plan notes at 0', async () => {
    put(
      '1.Projects/Fitness/Workstreams/Cardio.md',
      '---\nstatus: in-progress\n---\n# Cardio\n\n## Habits\n\n- Run 5k 🔁 every week on Monday, Wednesday and Friday\n- Stretch 10m 🔁 every day\n',
    );
    put(
      '2.Areas/Health/Health.md',
      '# Health\n\n## Habits\n\n- Sleep 8h 🔁 every day\n',
    );
    put(
      'Plans/2026/Daily/2026-12-26.md',
      '# 2026-12-26\n\n## Habits\n\n- Run 5k 🔁 every day\n',
    );
    put('1.Projects/Fitness/Fitness.md', '# Fitness\n');
    const graph = await vault.viewGraph();
    const node = (id: string) => graph.nodes.find((n) => n.id === id)!;
    expect(node('1.Projects/Fitness/Workstreams/Cardio.md').habitCount).toBe(2);
    expect(node('2.Areas/Health/Health.md').habitCount).toBe(1);
    expect(node('Plans/2026/Daily/2026-12-26.md').habitCount).toBe(0);
    expect(node('1.Projects/Fitness/Fitness.md').habitCount).toBe(0);
  });

  it('recognizes structured video courses under 0.Raw/Courses and type: course with folded lessons and concepts', async () => {
    put(
      '3.Resources/0.Raw/Courses/Angular Signals/index.md',
      '---\nraw_role: course-index\n---\n# Angular Signals\n',
    );
    put(
      '3.Resources/0.Raw/Courses/Angular Signals/lessons/01-Intro.md',
      '---\nraw_role: lesson\nstatus: done\n---\n# Lesson 1: Intro\n',
    );
    put(
      '3.Resources/0.Raw/Courses/Angular Signals/lessons/02-Effects.md',
      '---\nraw_role: lesson\n---\n# Lesson 2: Effects\n',
    );
    put(
      '3.Resources/Concepts/Signal Graph.md',
      '---\ntype: concept\n---\n# Signal Graph\n\nFrom [[01-Intro]].\n',
    );
    put(
      '1.Projects/Rust Course/Rust Course.md',
      '---\ntype: course\n---\n# Rust Course\n',
    );
    put(
      '1.Projects/Rust Course/01-Ownership.md',
      '---\nwatched: true\n---\n# Ownership\n',
    );

    const graph = await vault.viewGraph();
    const node = (id: string) => graph.nodes.find((n) => n.id === id)!;

    expect(
      node('3.Resources/0.Raw/Courses/Angular Signals/index.md'),
    ).toMatchObject({
      raw: true,
      rawRole: 'course-index',
      project: false,
      lessonCount: 2,
      lessonsComplete: 1,
      conceptsFrom: ['3.Resources/Concepts/Signal Graph.md'],
    });
    expect(
      node('3.Resources/0.Raw/Courses/Angular Signals/lessons/01-Intro.md'),
    ).toMatchObject({
      raw: true,
      rawRole: 'lesson',
      course: '3.Resources/0.Raw/Courses/Angular Signals/index.md',
      conceptsFrom: ['3.Resources/Concepts/Signal Graph.md'],
    });
    expect(node('1.Projects/Rust Course/Rust Course.md')).toMatchObject({
      raw: true,
      rawRole: 'course-index',
      project: false,
      lessonCount: 1,
      lessonsComplete: 1,
    });
    expect(node('1.Projects/Rust Course/01-Ownership.md')).toMatchObject({
      raw: true,
      rawRole: 'lesson',
      project: false,
      course: '1.Projects/Rust Course/Rust Course.md',
    });
  });

  it('marks planning notes under Plans/ with their plan level separately from out-of-place notes and excludes Plans/Templates/', async () => {
    put('Plans/Yearly/2026.md', '# 2026\n');
    put('Plans/Quarterly/2026-Q4.md', '# 2026-Q4\n');
    put('Plans/Monthly/2026-11.md', '# 2026-11\n');
    put('Plans/Weekly/2026-W46.md', '# 2026-W46\n');
    put('Plans/Daily/2026/11-November/2026-11-01.md', '# 2026-11-01\n');
    put('Plans/Templates/Daily.md', '# Daily\n');
    put('Loose.md', '# Loose\n');
    const graph = await vault.viewGraph();
    const node = (id: string) => graph.nodes.find((n) => n.id === id);
    expect(node('Plans/Yearly/2026.md')).toMatchObject({
      bucket: null,
      plan: true,
      planLevel: 'year',
    });
    expect(node('Plans/Quarterly/2026-Q4.md')).toMatchObject({
      bucket: null,
      plan: true,
      planLevel: 'quarter',
    });
    expect(node('Plans/Monthly/2026-11.md')).toMatchObject({
      bucket: null,
      plan: true,
      planLevel: 'month',
    });
    expect(node('Plans/Weekly/2026-W46.md')).toMatchObject({
      bucket: null,
      plan: true,
      planLevel: 'week',
    });
    expect(node('Plans/Daily/2026/11-November/2026-11-01.md')).toMatchObject({
      bucket: null,
      plan: true,
      planLevel: 'day',
    });
    expect(node('Plans/Templates/Daily.md')).toBeUndefined();
    expect(node('Loose.md')).toMatchObject({
      bucket: null,
      plan: false,
      planLevel: null,
    });
  });

  it('connects notes with scheduled tasks and weekly plans to the matching daily plan', async () => {
    put(
      '1.Projects/Expo/Workstreams/Talks.md',
      '- [ ] Announce keynote #S ⏳ 2026-11-23\n- [ ] Second task #S ⏳ 2026-11-23\n- [ ] Missing day #S ⏳ 2026-11-24\n',
    );
    put('Plans/Weekly/2026-W48.md', '# 2026-W48\n');
    put('Plans/Daily/2026/11-November/2026-11-23.md', '# 2026-11-23\n');
    const graph = await vault.viewGraph();
    const scheduled = graph.edges.filter((e) => e.kind === 'scheduled');
    expect(scheduled).toEqual([
      {
        source: 'Plans/Daily/2026/11-November/2026-11-23.md',
        target: '1.Projects/Expo/Workstreams/Talks.md',
        kind: 'scheduled',
      },
      {
        source: 'Plans/Weekly/2026-W48.md',
        target: 'Plans/Daily/2026/11-November/2026-11-23.md',
        kind: 'scheduled',
      },
    ]);
  });

  it('counts the notes and concept notes made from each raw source', async () => {
    const home = '3.Resources/0.Raw/Books/A/B';
    put(
      `${home}/text.md`,
      '---\ntitle: "B"\naliases: ["B"]\nraw_role: "index"\n---\n# B\n',
    );
    put(
      `${home}/chapters/01 One.md`,
      '---\ntitle: "Chapter 1: One"\nraw_role: "chapter"\npages: "1-2"\n---\n',
    );
    put('0.Inbox/Reading B.md', 'Notes on [[B]].\n');
    put(
      '3.Resources/Concepts/Idea.md',
      `---\ntype: "concept"\n---\nFrom [[${home}/chapters/01 One|ch 1]].\n`,
    );
    const graph = await vault.viewGraph();
    const node = (id: string) => graph.nodes.find((n) => n.id === id)!;
    expect(node(`${home}/text.md`)).toMatchObject({
      notesFrom: ['0.Inbox/Reading B.md'],
      conceptsFrom: ['3.Resources/Concepts/Idea.md'],
    });
    expect(node(`${home}/chapters/01 One.md`)).toMatchObject({
      notesFrom: null,
      conceptsFrom: ['3.Resources/Concepts/Idea.md'],
    });
    expect(node('3.Resources/TS/Promises.md')).toMatchObject({
      notesFrom: null,
      conceptsFrom: null,
    });
  });

  it("ties each chapter to its book's index and counts a book's chapters", async () => {
    const home = '3.Resources/0.Raw/Books/A/B';
    put(`${home}/text.md`, '---\ntitle: "B"\nraw_role: "index"\n---\n# B\n');
    put(
      `${home}/chapters/01 One.md`,
      '---\ntitle: "Chapter 1: One"\nraw_role: "chapter"\npages: "1-2"\n---\n',
    );
    put(
      `${home}/chapters/02 Two.md`,
      '---\ntitle: "Chapter 2: Two (1 of 2)"\nraw_role: "chapter"\nsection: "1 of 2"\npages: "3-4"\n---\n',
    );
    const graph = await vault.viewGraph();
    const node = (id: string) => graph.nodes.find((n) => n.id === id)!;
    expect(node(`${home}/text.md`)).toMatchObject({
      rawRole: 'index',
      chapterCount: 2,
      book: null,
      label: 'B',
    });
    expect(node(`${home}/chapters/02 Two.md`)).toMatchObject({
      rawRole: 'chapter',
      book: `${home}/text.md`,
      label: '2. Two (1/2)',
    });
    expect(node('3.Resources/TS/Promises.md')).toMatchObject({
      rawRole: null,
      book: null,
      chapterCount: null,
      concept: false,
    });
  });

  it('populates per-chapter conceptsFrom matching unified book/chapter linkage', async () => {
    const home = '3.Resources/0.Raw/Books/A/B';
    const ch1 = `${home}/chapters/01 One.md`;
    const ch2 = `${home}/chapters/02 Two.md`;
    const concept1 = '3.Resources/Concepts/Idea One.md';
    const concept2 = '3.Resources/Concepts/Idea Two.md';
    put(`${home}/text.md`, '---\ntitle: "B"\nraw_role: "index"\n---\n# B\n');
    put(
      ch1,
      '---\ntitle: "Chapter 1: One"\nraw_role: "chapter"\npages: "1-2"\n---\n## Page 1\n\nBody.\n',
    );
    put(
      ch2,
      '---\ntitle: "Chapter 2: Two"\nraw_role: "chapter"\npages: "3-4"\n---\n## Page 3\n\nBody.\n',
    );
    put(
      concept1,
      `---\ntype: concept\naskesis_id: c-one\nsource_passages:\n  - quote: "A real passage from chapter one"\n    note: "${ch1}"\n    pages: "1"\n---\n# Idea One\n\nCore idea.\n`,
    );
    put(
      concept2,
      `---\ntype: concept\naskesis_id: c-two\n---\n# Idea Two\n\nSee [[${ch1.replace(/\.md$/, '')}]].\n`,
    );
    const graph = await vault.viewGraph();
    const node = (id: string) => graph.nodes.find((n) => n.id === id)!;
    expect(node(`${home}/text.md`).conceptsFrom).toEqual([concept1, concept2]);
    expect(node(ch1).conceptsFrom).toEqual([concept1, concept2]);
    expect(node(ch2).conceptsFrom).toEqual([]);
    expect(node(concept1).conceptsFrom).toBeNull();
  });

  it('serves expression nodes, direct + transitive lineage, provenance edges, and reverse expressionsFrom in /graph.json', async () => {
    const home = '3.Resources/0.Raw/Books/Brown/Make It Stick';
    const bookIndex = `${home}/text.md`;
    const ch1 = `${home}/chapters/01 Retrieval.md`;
    const standaloneRaw = '3.Resources/0.Raw/Article.md';
    const concept = '3.Resources/Concepts/Retrieval.md';
    const blog = '2.Areas/Writing/Why Retrieval Works.md';
    const xPost = '1.Projects/Launch/Quick Thread.md';

    put(
      bookIndex,
      '---\ntitle: "Make It Stick"\nraw_role: "index"\n---\n# Make It Stick\n',
    );
    put(
      ch1,
      '---\ntitle: "Chapter 1: Retrieval"\nraw_role: "chapter"\npages: "1-10"\n---\n## Page 1\n\nRetrieval strengthens memory.\n',
    );
    put(standaloneRaw, '---\ntitle: "Article"\n---\n# Article\n');
    put(
      concept,
      [
        '---',
        'title: "Retrieval"',
        'type: "concept"',
        'core_assertions:',
        '  - "Active recall strengthens memory"',
        'source_passages:',
        '  - quote: "Retrieval strengthens memory."',
        `    note: "${ch1}"`,
        '    pages: "1"',
        '---',
        '# Retrieval',
      ].join('\n'),
    );
    put(
      blog,
      [
        '---',
        'title: "Why Retrieval Works"',
        'type: "expression"',
        'expression_kind: "blog"',
        'status: "published"',
        'url: "https://example.com/retrieval"',
        'repo_path: "docs/blog/2026-04-10-retrieval.md"',
        'published_on: "2026-04-10"',
        'from_concepts:',
        `  - "${concept}"`,
        'from_notes: []',
        '---',
        '# Why Retrieval Works',
      ].join('\n'),
    );
    put(
      xPost,
      [
        '---',
        'title: "Quick Thread"',
        'type: "expression"',
        'expression_kind: "x"',
        'status: "draft"',
        'from_concepts: []',
        'from_notes:',
        `  - "${standaloneRaw}"`,
        '---',
        '# Quick Thread',
      ].join('\n'),
    );

    const res = await get('/graph.json');
    expect(res.status).toBe(200);
    const graph = JSON.parse(res.body) as Awaited<
      ReturnType<Vault['viewGraph']>
    >;
    const node = (id: string) => graph.nodes.find((n) => n.id === id)!;

    expect(node(blog)).toMatchObject({
      expression: true,
      expressionKind: 'blog',
      expressionStatus: 'published',
      expressionUrl: 'https://example.com/retrieval',
      repoPath: 'docs/blog/2026-04-10-retrieval.md',
      publishedOn: '2026-04-10',
      raw: false,
      concept: false,
      project: false,
      workstream: false,
      sourceConcepts: [concept],
      directSourceRawNotes: [],
      sourceRawNotes: [ch1],
    });
    expect(node(xPost)).toMatchObject({
      expression: true,
      expressionKind: 'x',
      expressionStatus: 'draft',
      project: false,
      sourceConcepts: [],
      directSourceRawNotes: [standaloneRaw],
      sourceRawNotes: [standaloneRaw],
    });
    expect(node(concept).expressionsFrom).toEqual([blog]);
    expect(node(ch1).expressionsFrom).toEqual([blog]);
    expect(node(bookIndex).expressionsFrom).toEqual([blog]);
    expect(node(standaloneRaw).expressionsFrom).toEqual([xPost]);

    const hasEdge = (a: string, b: string) =>
      graph.edges.some(
        (e) =>
          (e.source === a && e.target === b) ||
          (e.source === b && e.target === a),
      );
    expect(hasEdge(concept, blog)).toBe(true);
    expect(hasEdge(standaloneRaw, xPost)).toBe(true);
  });

  it('serves presentation hubs, folded slides, progress counts, aggregated lineage, and 1.Projects independence in /graph.json', async () => {
    const raw = '3.Resources/0.Raw/Article.md';
    const conceptA = '3.Resources/Concepts/Spacing.md';
    const conceptB = '3.Resources/Concepts/Retrieval.md';
    const projectNote = '1.Projects/Conf2026/Conf2026.md';
    const pres = '1.Projects/Conf2026/Stop Chatting/index.md';
    const slide1 = '1.Projects/Conf2026/Stop Chatting/01-hook.md';
    const slide2 = '1.Projects/Conf2026/Stop Chatting/02-demo.md';

    put(raw, '---\ntitle: "Article"\n---\n# Article\n');
    put(
      conceptA,
      `---\ntitle: "Spacing"\ntype: "concept"\nfrom_notes:\n  - "${raw}"\n---\n# Spacing\n`,
    );
    put(
      conceptB,
      '---\ntitle: "Retrieval"\ntype: "concept"\n---\n# Retrieval\n',
    );
    put(
      projectNote,
      '---\ntitle: "Conf2026"\nstatus: in-progress\n---\n# Conf2026\n',
    );
    put(
      pres,
      [
        '---',
        'title: "Stop Chatting"',
        'type: "expression"',
        'expression_kind: "presentation"',
        'status: "draft"',
        'from_concepts:',
        `  - "${conceptA}"`,
        '---',
        '# Stop Chatting',
        '',
        'Part of [[Conf2026]].',
      ].join('\n'),
    );
    put(
      slide1,
      [
        '---',
        'title: "The Hook"',
        'type: "slide"',
        `slide_of: "${pres}"`,
        'order: 1',
        'phase: "Problem"',
        'status: "ready"',
        'from_concepts:',
        `  - "${conceptB}"`,
        '---',
        '# The Hook',
        '',
        '## Personal Note',
        '',
        'My angle.',
      ].join('\n'),
    );
    put(
      slide2,
      [
        '---',
        'title: "Live Demo"',
        'type: "slide"',
        `slide_of: "${pres}"`,
        'order: 2',
        'phase: "Solution"',
        'status: "idea"',
        '---',
        '# Live Demo',
        '',
        '## Personal Note',
        '',
      ].join('\n'),
    );

    const res = await get('/graph.json');
    expect(res.status).toBe(200);
    const graph = JSON.parse(res.body) as Awaited<
      ReturnType<Vault['viewGraph']>
    >;
    const node = (id: string) => graph.nodes.find((n) => n.id === id)!;

    expect(node(pres)).toMatchObject({
      expression: true,
      expressionKind: 'presentation',
      project: false,
      slide: false,
      slideCount: 2,
      slidesPrompted: 1,
      slidesReady: 1,
      sourceConcepts: [conceptB, conceptA],
      sourceRawNotes: [raw],
    });
    expect(node(slide1)).toMatchObject({
      slide: true,
      project: false,
      raw: false,
      presentation: pres,
      slideOrder: 1,
      slidePhase: 'Problem',
      slideStatus: 'ready',
      hasPersonalNote: true,
      sourceConcepts: [conceptB],
    });
    expect(node(slide2)).toMatchObject({
      slide: true,
      project: false,
      presentation: pres,
      slideOrder: 2,
      slideStatus: 'idea',
      hasPersonalNote: false,
    });
    expect(node(conceptA).expressionsFrom).toEqual([pres]);
    expect(node(conceptB).expressionsFrom).toEqual([pres]);
    expect(node(raw).expressionsFrom).toEqual([pres]);
  });
});

describe('the graph file', () => {
  it('viewGraph replaces the previous file', async () => {
    put(GRAPH_FILE, 'stale');
    await createVault(dir, {
      now: () => new Date('2026-10-24T00:00:00Z'),
    }).viewGraph();
    expect(
      JSON.parse(readFileSync(join(dir, GRAPH_FILE), 'utf-8')).generatedAt,
    ).toBe('2026-10-24T00:00:00.000Z');
  });
});
