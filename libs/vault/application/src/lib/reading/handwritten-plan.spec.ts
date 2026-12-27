import type { FrontmatterParser } from '@ai-coach/vault-domain';
import { createMemoryNoteStore } from '../../testing/memory-store.js';
import { extendConcept } from '../climb/extend-concept.js';
import { loadTree, scanVault } from '../notes/scan.js';
import { searchPassages } from '../notes/search.js';
import { planConcept } from './concept-plan.js';
import { listRaw } from './convert-units.js';
import {
  buildRawView,
  executeArchiveHandwritten,
  listInboxImages,
  planArchiveHandwritten,
  readInboxImage,
  readRawImage,
  saveInboxImage,
} from './handwritten-plan.js';

const simpleParser: FrontmatterParser = (content) => {
  const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) return { data: {}, content };
  const data: Record<string, unknown> = {};
  const lines = match[1].split('\n');
  let currentKey: string | null = null;
  for (const line of lines) {
    const item = line.match(/^\s+-\s+(.+)$/);
    if (item && currentKey) {
      const arr = Array.isArray(data[currentKey])
        ? (data[currentKey] as unknown[])
        : [];
      arr.push(JSON.parse(item[1]));
      data[currentKey] = arr;
      continue;
    }
    const kv = line.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!kv) continue;
    currentKey = kv[1];
    const raw = kv[2].trim();
    if (!raw || raw === '[]') {
      data[currentKey] = [];
    } else {
      data[currentKey] = JSON.parse(raw);
    }
  }
  return { data, content: match[2] };
};

describe('handwritten application use cases', () => {
  it('lists and reads inbox images while enforcing size cap before readBytes', async () => {
    const store = createMemoryNoteStore({
      '0.Inbox/note.md': '# Text note\n',
    });
    await store.writeBytes('0.Inbox/p1.png', new Uint8Array([1, 2, 3, 4]));
    await store.writeBytes('0.Inbox/p2.jpg', new Uint8Array([5, 6]));
    await store.writeBytes('0.Inbox/skip.heic', new Uint8Array([9]));
    await store.writeBytes('1.Projects/other.png', new Uint8Array([7]));

    const tree = await loadTree(store, simpleParser);
    const items = await listInboxImages(tree, store);
    expect(items.map((i) => i.path)).toEqual([
      '0.Inbox/p1.png',
      '0.Inbox/p2.jpg',
    ]);
    expect(items[0]?.mimeType).toBe('image/png');
    expect(items[0]?.sizeBytes).toBe(4);

    let readBytesCalled = false;
    const cappedStore = {
      ...store,
      fileSize: async () => 11 * 1024 * 1024,
      readBytes: async (p: string) => {
        readBytesCalled = true;
        return store.readBytes(p);
      },
    };
    const tooLarge = await readInboxImage(cappedStore, '0.Inbox/p1.png');
    expect(tooLarge.ok).toBe(false);
    expect(readBytesCalled).toBe(false);

    const outside = await readInboxImage(store, '1.Projects/other.png');
    expect(outside.ok).toBe(false);

    const ok = await readInboxImage(store, '0.Inbox/p1.png');
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.mimeType).toBe('image/png');
      expect(ok.sizeBytes).toBe(4);
    }
  });

  it('previews, executes multi-page archive, refuses collisions, and serves rawView', async () => {
    const store = createMemoryNoteStore({
      '1.Projects/Meetups/plan.md': '# Meetups\n\nBody.\n',
      '3.Resources/0.Raw/Books/Author/Book/e-book.pdf': 'pdf',
    });
    await store.writeBytes('0.Inbox/a.jpeg', new Uint8Array([1, 2]));
    await store.writeBytes('0.Inbox/b.png', new Uint8Array([3, 4]));
    await store.writeBytes('0.Inbox/pending.webp', new Uint8Array([5]));

    const tree = await loadTree(store, simpleParser);
    const notes = await scanVault(store, simpleParser);
    const plan = planArchiveHandwritten(tree, notes, {
      date: '2026-12-26',
      pages: ['0.Inbox/a.jpeg', '0.Inbox/b.png'],
      transcription: 'Page 1 and page 2 notes.',
      distilled: [
        '1.Projects/Meetups/plan.md',
        '3.Resources/Concepts/Planned.md',
      ],
    });
    expect(plan.errors).toEqual([]);
    expect(plan.collisions).toEqual([]);
    expect(plan.warnings).toHaveLength(1);
    expect(plan.notePath).toBe(
      '3.Resources/0.Raw/Handwritten/2026-12-26/note.md',
    );
    expect(plan.moves).toEqual([
      {
        from: '0.Inbox/a.jpeg',
        to: '3.Resources/0.Raw/Handwritten/2026-12-26/p1.jpg',
        pageName: 'p1.jpg',
      },
      {
        from: '0.Inbox/b.png',
        to: '3.Resources/0.Raw/Handwritten/2026-12-26/p2.png',
        pageName: 'p2.png',
      },
    ]);

    await executeArchiveHandwritten(store, plan);
    expect(await store.exists('0.Inbox/a.jpeg')).toBe(false);
    expect(
      await store.exists('3.Resources/0.Raw/Handwritten/2026-12-26/p1.jpg'),
    ).toBe(true);
    expect(
      await store.exists('3.Resources/0.Raw/Handwritten/2026-12-26/p2.png'),
    ).toBe(true);
    expect(
      await store.exists('3.Resources/0.Raw/Handwritten/2026-12-26/note.md'),
    ).toBe(true);

    const treeAfter = await loadTree(store, simpleParser);
    const notesAfter = await scanVault(store, simpleParser);

    const collisionPlan = planArchiveHandwritten(treeAfter, notesAfter, {
      date: '2026-12-26',
      pages: ['0.Inbox/pending.webp'],
      transcription: 'Duplicate date.',
    });
    expect(collisionPlan.collisions.length).toBeGreaterThan(0);

    const rawItems = listRaw(treeAfter, notesAfter);
    expect(rawItems.some((r) => r.path.includes('Handwritten'))).toBe(false);
    expect(rawItems.some((r) => r.path.endsWith('e-book.pdf'))).toBe(true);

    const passageHits = await searchPassages(
      async (docs) => new Map(docs.map((d) => [d.id, 1])),
      notesAfter,
      'Page 1',
    );
    expect(passageHits).toEqual([]);

    const conceptPlan = planConcept(
      treeAfter,
      notesAfter,
      {
        title: 'Planned',
        summary: 'Distilled from handwritten note.',
        core_assertions: ['Handwritten notes feed concepts cleanly.'],
        from_notes: ['3.Resources/0.Raw/Handwritten/2026-12-26/note.md'],
      },
      '2026-12-26',
    );
    expect(conceptPlan.errors).toEqual([]);

    const view = await buildRawView(treeAfter, notesAfter, store);
    expect(view.archived).toHaveLength(1);
    expect(view.archived[0]?.pages.map((p) => p.name)).toEqual([
      'p1.jpg',
      'p2.png',
    ]);
    expect(view.pending.map((p) => p.path)).toEqual(['0.Inbox/pending.webp']);

    expect(
      await readRawImage(
        store,
        '3.Resources/0.Raw/Handwritten/2026-12-26/p1.jpg',
      ),
    ).not.toBeNull();
    expect(await readRawImage(store, '0.Inbox/pending.webp')).not.toBeNull();
    expect(
      await readRawImage(
        store,
        '3.Resources/0.Raw/Books/Author/Book/e-book.pdf',
      ),
    ).toBeNull();
    expect(await readRawImage(store, '../secret.png')).toBeNull();
  });

  it('allows extendConcept from archived handwritten note', async () => {
    const hwPath = '3.Resources/0.Raw/Handwritten/2026-12-26/note.md';
    const conceptPath = '3.Resources/Concepts/Idea.md';
    const store = createMemoryNoteStore({
      [hwPath]: [
        '---',
        'title: "Handwritten Note — 2026-12-26"',
        'type: "handwritten-note"',
        'date: "2026-12-26"',
        'pages:',
        '  - "p1.jpg"',
        'distilled: []',
        '---',
        '',
        '# Handwritten Note — 2026-12-26',
        '',
        '## Transcription',
        '',
        'Insight.',
        '',
      ].join('\n'),
      [conceptPath]: [
        '---',
        'title: "Idea"',
        'type: "concept"',
        'core_assertions:',
        '  - "Existing claim"',
        'forbidden_buzzwords: []',
        'source_passages: []',
        'from_notes: []',
        '---',
        '',
        '# Idea',
        '',
        'Summary.',
        '',
      ].join('\n'),
    });
    const tree = await loadTree(store, simpleParser);
    const notes = await scanVault(store, simpleParser);
    const extended = extendConcept(tree, notes, [], {
      note: conceptPath,
      from_notes: [hwPath],
    });
    expect(extended.errors).toEqual([]);
  });

  it('saves uploaded inbox images safely without overwriting existing files', async () => {
    const store = createMemoryNoteStore({});
    const first = await saveInboxImage(
      store,
      'daily.jpg',
      new Uint8Array([255, 216, 255]),
    );
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.item).toEqual({
        path: '0.Inbox/daily.jpg',
        name: 'daily.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 3,
      });
    }

    const second = await saveInboxImage(
      store,
      'daily.jpg',
      new Uint8Array([255, 216, 255, 224]),
    );
    expect(second.ok).toBe(true);
    if (second.ok) {
      expect(second.item.path).toBe('0.Inbox/daily-2.jpg');
      expect(second.item.name).toBe('daily-2.jpg');
      expect(second.item.sizeBytes).toBe(4);
    }

    expect(await store.readBytes('0.Inbox/daily.jpg')).toEqual(
      new Uint8Array([255, 216, 255]),
    );
    expect(await store.readBytes('0.Inbox/daily-2.jpg')).toEqual(
      new Uint8Array([255, 216, 255, 224]),
    );

    const traversal = await saveInboxImage(
      store,
      '../escape.png',
      new Uint8Array([1, 2, 3]),
    );
    expect(traversal.ok).toBe(false);
    if (!traversal.ok) expect(traversal.status).toBe(400);

    const unsupported = await saveInboxImage(
      store,
      'note.pdf',
      new Uint8Array([1, 2, 3]),
    );
    expect(unsupported.ok).toBe(false);
    if (!unsupported.ok) expect(unsupported.status).toBe(400);

    const empty = await saveInboxImage(store, 'empty.png', new Uint8Array(0));
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.status).toBe(400);

    const oversized = await saveInboxImage(
      store,
      'huge.png',
      new Uint8Array(11),
      10,
    );
    expect(oversized.ok).toBe(false);
    if (!oversized.ok) expect(oversized.status).toBe(413);
  });
});
