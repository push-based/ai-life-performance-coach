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
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { Vault } from '@askesis/vault-application';
import { createVaultServer } from '../../mcp/server.js';
import { createVault } from '../fixtures.js';

let dir: string;
let vault: Vault;
let client: Client;

function put(rel: string, content: string): void {
  const abs = join(dir, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content);
}

async function call(name: string, args: Record<string, unknown> = {}) {
  const res = await client.callTool({ name, arguments: args });
  const text = (res.content as { type: string; text?: string }[])
    .map((c) => c.text ?? '')
    .join('\n');
  let parsed: unknown = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }
  return { isError: Boolean(res.isError), data: parsed, text };
}

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'vault-expressions-'));
  put(
    '3.Resources/0.Raw/Books/Brown/Make It Stick/text.md',
    '---\ntitle: "Make It Stick"\nraw_role: "index"\n---\n# Make It Stick\n',
  );
  put(
    '3.Resources/0.Raw/Books/Brown/Make It Stick/chapters/01 Retrieval.md',
    '---\ntitle: "Chapter 1: Retrieval"\nraw_role: "chapter"\npages: "1-10"\n---\n## Page 1\n\nRetrieval strengthens memory over time.\n',
  );
  put(
    '3.Resources/0.Raw/Standalone Article.md',
    '---\ntitle: "Standalone Article"\n---\n# Standalone Article\n\nRaw article notes.\n',
  );
  put(
    '3.Resources/Concepts/Retrieval Practice.md',
    [
      '---',
      'title: "Retrieval Practice"',
      'type: "concept"',
      'core_assertions:',
      '  - "Active recall strengthens memory traces"',
      'source_passages:',
      '  - quote: "Retrieval strengthens memory over time."',
      '    note: "3.Resources/0.Raw/Books/Brown/Make It Stick/chapters/01 Retrieval.md"',
      '    pages: "1"',
      'created: "2026-01-01"',
      '---',
      '',
      '# Retrieval Practice',
      '',
      'Recalling from memory beats re-reading.',
      '',
    ].join('\n'),
  );
  put('2.Areas/Writing/Scratch.md', '# Scratch\n\nOrdinary note.\n');

  vault = createVault(dir, {
    now: () => new Date('2026-04-10T12:00:00Z'),
  });
  const server = createVaultServer({
    vault,
    pkg: { name: 'ai-coach', version: '0.0.0' },
  });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  client = new Client({ name: 'expressions-test', version: '0.0.0' });
  await client.connect(clientSide);
});

afterEach(async () => {
  await client.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('expression MCP tools and guardrails', () => {
  it('rejects invalid expression_kind, unresolved links, and non-concept targets in from_concepts', async () => {
    const badKind = await call('create_expression', {
      title: 'Bad Kind',
      expression_kind: 'podcast',
    });
    expect(badKind.isError).toBe(true);

    const badLinks = await call('create_expression', {
      title: 'Bad Links',
      expression_kind: 'blog',
      from_concepts: [
        '3.Resources/Concepts/Missing.md',
        '2.Areas/Writing/Scratch.md',
      ],
      from_notes: ['3.Resources/0.Raw/Missing.md'],
    });
    expect(badLinks.isError).toBe(true);
    expect(badLinks.text).toContain(
      'from_concepts: no note 3.Resources/Concepts/Missing.md',
    );
    expect(badLinks.text).toContain(
      'from_concepts: 2.Areas/Writing/Scratch.md is not a concept note',
    );
    expect(badLinks.text).toContain(
      'from_notes: no note 3.Resources/0.Raw/Missing.md',
    );
    expect(existsSync(join(dir, '2.Areas/Writing/Bad Links.md'))).toBe(false);
  });

  it('previews on execute: false, writes on execute: true, allows zero sources with warning, and filters via list_expressions', async () => {
    const preview = await call('create_expression', {
      title: 'Why Retrieval Works',
      expression_kind: 'blog',
      status: 'published',
      from_concepts: ['3.Resources/Concepts/Retrieval Practice.md'],
      url: 'https://example.com/retrieval',
      repo_path: 'docs/blog/2026-04-10-retrieval.md',
      published_on: '2026-04-10',
      body: 'A published post.',
      execute: false,
    });
    expect(preview.isError).toBe(false);
    expect(preview.data).toMatchObject({
      executed: false,
      path: '2.Areas/Writing/Why Retrieval Works.md',
      errors: [],
      warnings: [],
    });
    expect(
      existsSync(join(dir, '2.Areas/Writing/Why Retrieval Works.md')),
    ).toBe(false);

    const written = await call('create_expression', {
      title: 'Why Retrieval Works',
      expression_kind: 'blog',
      status: 'published',
      from_concepts: ['3.Resources/Concepts/Retrieval Practice.md'],
      url: 'https://example.com/retrieval',
      repo_path: 'docs/blog/2026-04-10-retrieval.md',
      published_on: '2026-04-10',
      body: 'A published post.',
      execute: true,
    });
    expect(written.isError).toBe(false);
    expect(written.data).toMatchObject({ executed: true });
    const content = readFileSync(
      join(dir, '2.Areas/Writing/Why Retrieval Works.md'),
      'utf8',
    );
    expect(content).toContain('type: "expression"');
    expect(content).toContain('expression_kind: "blog"');

    const standalone = await call('create_expression', {
      title: 'Standalone Thought',
      expression_kind: 'x',
      execute: true,
    });
    expect(standalone.isError).toBe(false);
    expect(standalone.data).toMatchObject({ executed: true });
    expect((standalone.data as { warnings: string[] }).warnings.length).toBe(1);

    const byKind = await call('list_expressions', { expression_kind: 'blog' });
    expect(byKind.data).toEqual([
      expect.objectContaining({
        path: '2.Areas/Writing/Why Retrieval Works.md',
        expression_kind: 'blog',
        status: 'published',
        source_concepts: ['3.Resources/Concepts/Retrieval Practice.md'],
        source_raw_notes: [
          '3.Resources/0.Raw/Books/Brown/Make It Stick/chapters/01 Retrieval.md',
        ],
      }),
    ]);

    const byTransitiveRaw = await call('list_expressions', {
      source:
        '3.Resources/0.Raw/Books/Brown/Make It Stick/chapters/01 Retrieval.md',
    });
    expect(
      (byTransitiveRaw.data as { path: string }[]).map((e) => e.path),
    ).toEqual(['2.Areas/Writing/Why Retrieval Works.md']);

    const listedNotes = await call('list_notes', { expression: true });
    expect(
      (listedNotes.data as { notes: { path: string; expression: boolean }[] })
        .notes,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: '2.Areas/Writing/Why Retrieval Works.md',
          expression: true,
        }),
        expect.objectContaining({
          path: '2.Areas/Writing/Standalone Thought.md',
          expression: true,
        }),
      ]),
    );
  });

  it('keeps expressions out of due_for_review, record_session, tier2_payload, and list_raw', async () => {
    put(
      '3.Resources/0.Raw/Expression In Raw.md',
      '---\ntitle: "Expression In Raw"\ntype: "expression"\nexpression_kind: "article"\nstatus: "draft"\n---\n# Expression In Raw\n',
    );
    put(
      '3.Resources/Expression In Resources.md',
      '---\ntitle: "Expression In Resources"\ntype: "expression"\nexpression_kind: "linkedin"\nstatus: "published"\ncreated: "2026-01-01"\n---\n# Expression In Resources\n',
    );

    const due = await call('due_for_review', { today: '2026-04-10' });
    const dueData = due.data as {
      due: { path: string }[];
      unsparred: { path: string }[];
    };
    const allDuePaths = [
      ...dueData.due.map((d) => d.path),
      ...dueData.unsparred.map((u) => u.path),
    ];
    expect(allDuePaths).not.toContain('3.Resources/Expression In Resources.md');
    expect(allDuePaths).not.toContain('3.Resources/0.Raw/Expression In Raw.md');

    const raw = await call('list_raw');
    const rawPaths = (raw.data as { path: string }[]).map((r) => r.path);
    expect(rawPaths).not.toContain('3.Resources/0.Raw/Expression In Raw.md');

    const sparAttempt = await call('record_session', {
      tier: 1,
      date: '2026-04-10',
      items: [
        {
          note: '3.Resources/Expression In Resources.md',
          challenge: 'Explain',
          answer: 'Answer',
          verdict: 'pass',
          next_review: '2026-04-17',
        },
      ],
      execute: true,
    });
    expect(sparAttempt.isError).toBe(true);
    expect(sparAttempt.text).toContain('expression note');

    const sessions = await vault.sessions();
    expect(sessions.sessions).toEqual([]);
  });
});
