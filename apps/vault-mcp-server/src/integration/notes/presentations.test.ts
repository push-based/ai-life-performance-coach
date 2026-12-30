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
  dir = mkdtempSync(join(tmpdir(), 'vault-presentations-'));
  put(
    '3.Resources/0.Raw/Books/Brown/Make It Stick/text.md',
    '---\ntitle: "Make It Stick"\nraw_role: "index"\n---\n# Make It Stick\n',
  );
  put(
    '3.Resources/0.Raw/Books/Brown/Make It Stick/chapters/01 Retrieval.md',
    '---\ntitle: "Chapter 1: Retrieval"\nraw_role: "chapter"\npages: "1-10"\n---\n## Page 1\n\nRetrieval strengthens memory over time.\n',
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

  vault = createVault(dir, {
    now: () => new Date('2026-12-30T12:00:00Z'),
  });
  const server = createVaultServer({
    vault,
    pkg: { name: 'ai-coach', version: '0.0.0' },
  });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  client = new Client({ name: 'presentations-test', version: '0.0.0' });
  await client.connect(clientSide);
});

afterEach(async () => {
  await client.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('presentation MCP tools and guardrails', () => {
  it('creates, lists, upserts with versions, and exports a presentation', async () => {
    const preview = await call('create_presentation', {
      title: 'Stop Chatting',
      from_concepts: ['3.Resources/Concepts/Retrieval Practice.md'],
      slides: [
        {
          title: 'Opening Hook',
          phase: 'Problem',
          slide_type: 'STATEMENT',
          personal_note: 'Engineers waste hours repeating context in chat.',
        },
        {
          title: 'Next Phase',
          phase: 'Solution',
          slide_type: 'PHASE',
        },
      ],
      execute: false,
    });
    expect(preview.isError).toBe(false);
    expect(preview.data).toMatchObject({
      executed: false,
      path: '2.Areas/Public Speaking/Stop Chatting/index.md',
    });
    expect(
      existsSync(join(dir, '2.Areas/Public Speaking/Stop Chatting/index.md')),
    ).toBe(false);

    const created = await call('create_presentation', {
      title: 'Stop Chatting',
      from_concepts: ['3.Resources/Concepts/Retrieval Practice.md'],
      slides: [
        {
          title: 'Opening Hook',
          phase: 'Problem',
          slide_type: 'STATEMENT',
          personal_note: 'Engineers waste hours repeating context in chat.',
        },
        {
          title: 'Next Phase',
          phase: 'Solution',
          slide_type: 'PHASE',
        },
      ],
      execute: true,
    });
    expect(created.isError).toBe(false);
    expect(created.data).toMatchObject({ executed: true });

    const slidePath =
      '2.Areas/Public Speaking/Stop Chatting/01-opening-hook.md';
    const upsertPreview = await call('upsert_slide', {
      presentation: 'Stop Chatting',
      path: slidePath,
      status: 'prompted',
      speaker_notes: 'Pause after the stat.',
      slide_prompt: 'STATEMENT slide with bold contrast.',
      execute: false,
    });
    expect(upsertPreview.isError).toBe(false);
    const versions = (
      upsertPreview.data as { versions: Record<string, string> }
    ).versions;
    expect(versions[slidePath]).toBeTruthy();

    const stale = await call('upsert_slide', {
      presentation: 'Stop Chatting',
      path: slidePath,
      status: 'prompted',
      speaker_notes: 'Pause after the stat.',
      slide_prompt: 'STATEMENT slide with bold contrast.',
      execute: true,
      versions: { [slidePath]: 'deadbeef0000' },
    });
    expect(stale.isError).toBe(true);
    expect(stale.text).toContain('changed since the preview');

    const upsertExec = await call('upsert_slide', {
      presentation: 'Stop Chatting',
      path: slidePath,
      status: 'prompted',
      speaker_notes: 'Pause after the stat.',
      slide_prompt: 'STATEMENT slide with bold contrast.',
      execute: true,
      versions,
    });
    expect(upsertExec.isError).toBe(false);
    expect(upsertExec.data).toMatchObject({ executed: true });

    const listed = await call('list_presentations');
    expect(listed.isError).toBe(false);
    expect(listed.data).toEqual([
      expect.objectContaining({
        path: '2.Areas/Public Speaking/Stop Chatting/index.md',
        title: 'Stop Chatting',
        slideCount: 2,
        slidesIdea: 1,
        slidesPrompted: 1,
        slidesReady: 0,
        sourceConcepts: ['3.Resources/Concepts/Retrieval Practice.md'],
      }),
    ]);

    const exported = await call('export_presentation_slides', {
      presentation: 'Stop Chatting',
    });
    expect(exported.isError).toBe(false);
    expect(exported.data).toMatchObject({
      presentation: {
        path: '2.Areas/Public Speaking/Stop Chatting/index.md',
        title: 'Stop Chatting',
      },
    });
    expect(
      (exported.data as { slides: { status: string; slidePrompt: string }[] })
        .slides[0],
    ).toMatchObject({
      status: 'prompted',
      slidePrompt: 'STATEMENT slide with bold contrast.',
    });
    expect(
      (exported.data as { bundleMarkdown: string }).bundleMarkdown,
    ).toContain('## Slide 01: Opening Hook');
  });

  it('enforces FR-002 personal-note gate across upsert_slide, set_frontmatter, and edit_note', async () => {
    await call('create_presentation', {
      title: 'Gate Test',
      slides: [{ title: 'Empty Phase', slide_type: 'PHASE' }],
      execute: true,
    });
    const slidePath = '2.Areas/Public Speaking/Gate Test/01-empty-phase.md';

    const viaUpsert = await call('upsert_slide', {
      presentation: 'Gate Test',
      path: slidePath,
      status: 'prompted',
      slide_prompt: 'PHASE divider.',
      execute: false,
    });
    expect(viaUpsert.isError).toBe(true);
    expect(viaUpsert.text).toContain('## Personal Note');

    const viaFrontmatter = await call('set_frontmatter', {
      note: slidePath,
      set: { status: 'prompted' },
      execute: false,
    });
    expect(viaFrontmatter.isError).toBe(true);
    expect(viaFrontmatter.text).toContain('## Personal Note');

    const viaEdit = await call('edit_note', {
      note: slidePath,
      heading: 'Personal Note',
      mode: 'replace',
      content: '<!-- empty comment -->\n\n## Slide Prompt\n\nSneaky prompt.',
      execute: false,
    });
    expect(viaEdit.isError).toBe(true);
    expect(viaEdit.text).toContain('## Personal Note');

    expect(readFileSync(join(dir, slidePath), 'utf8')).toContain(
      'status: "idea"',
    );
  });

  it('keeps slides out of due_for_review, record_session, and list_raw', async () => {
    put(
      '3.Resources/0.Raw/SlideInRaw.md',
      '---\ntitle: "Slide In Raw"\ntype: "slide"\nstatus: "idea"\ncreated: "2026-01-01"\n---\n# Slide In Raw\n\n## Personal Note\n\nNote.\n',
    );
    put(
      '3.Resources/SlideInResources.md',
      '---\ntitle: "Slide In Resources"\ntype: "slide"\nstatus: "idea"\ncreated: "2026-01-01"\n---\n# Slide In Resources\n\n## Personal Note\n\nNote.\n',
    );

    const due = await call('due_for_review', { today: '2026-12-30' });
    const dueData = due.data as {
      due: { path: string }[];
      unsparred: { path: string }[];
    };
    const allDue = [
      ...dueData.due.map((d) => d.path),
      ...dueData.unsparred.map((u) => u.path),
    ];
    expect(allDue).not.toContain('3.Resources/SlideInResources.md');
    expect(allDue).not.toContain('3.Resources/0.Raw/SlideInRaw.md');

    const raw = await call('list_raw');
    expect((raw.data as { path: string }[]).map((r) => r.path)).not.toContain(
      '3.Resources/0.Raw/SlideInRaw.md',
    );

    const spar = await call('record_session', {
      tier: 1,
      date: '2026-12-30',
      items: [
        {
          note: '3.Resources/SlideInResources.md',
          challenge: 'Q',
          answer: 'A',
          verdict: 'pass',
          next_review: '2027-01-05',
        },
      ],
      execute: true,
    });
    expect(spar.isError).toBe(true);
    expect(spar.text).toContain('slide note');
  });
});
