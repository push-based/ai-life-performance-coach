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
      'note.svg',
      new Uint8Array([1, 2, 3]),
    );
    expect(unsupported.ok).toBe(false);
    if (!unsupported.ok) expect(unsupported.status).toBe(400);

    const pdfOk = await saveInboxImage(
      store,
      'scan.pdf',
      new Uint8Array([37, 80, 68, 70]),
    );
    expect(pdfOk.ok).toBe(true);
    if (pdfOk.ok) {
      expect(pdfOk.item).toEqual({
        path: '0.Inbox/scan.pdf',
        name: 'scan.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 4,
      });
    }

    const pdfCollision = await saveInboxImage(
      store,
      'scan.pdf',
      new Uint8Array([37, 80, 68, 70, 45]),
    );
    expect(pdfCollision.ok).toBe(true);
    if (pdfCollision.ok) {
      expect(pdfCollision.item.path).toBe('0.Inbox/scan-2.pdf');
      expect(pdfCollision.item.name).toBe('scan-2.pdf');
    }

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

  it('lists, reads, previews, and archives multi-page scanned PDFs into ordered PNG pages', async () => {
    const store = createMemoryNoteStore({
      '3.Resources/0.Raw/Books/Author/Book/e-book.pdf': 'book-pdf',
    });
    const fakePdfBytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52]);
    await store.writeBytes('0.Inbox/scan.pdf', fakePdfBytes);
    await store.writeBytes('0.Inbox/extra.jpg', new Uint8Array([255, 216]));

    const fakeRenderer = async (
      _bytes: Uint8Array,
      opts?: { page?: number; countOnly?: boolean },
    ) => {
      if (opts?.countOnly) return { pageCount: 2, pages: [] };
      const all = [
        {
          page: 1,
          width: 100,
          height: 140,
          bytes: new Uint8Array([137, 80, 78, 71, 1]),
        },
        {
          page: 2,
          width: 100,
          height: 140,
          bytes: new Uint8Array([137, 80, 78, 71, 2]),
        },
      ];
      if (opts?.page !== undefined) {
        return {
          pageCount: 2,
          pages: all.filter((p) => p.page === opts.page),
        };
      }
      return { pageCount: 2, pages: all };
    };

    const tree = await loadTree(store, simpleParser);
    const items = await listInboxImages(tree, store, fakeRenderer);
    expect(items).toEqual([
      {
        path: '0.Inbox/extra.jpg',
        name: 'extra.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 2,
      },
      {
        path: '0.Inbox/scan.pdf',
        name: 'scan.pdf',
        mimeType: 'application/pdf',
        sizeBytes: fakePdfBytes.byteLength,
        pageCount: 2,
      },
    ]);

    const page1 = await readInboxImage(
      store,
      '0.Inbox/scan.pdf',
      { page: 1 },
      fakeRenderer,
    );
    expect(page1.ok).toBe(true);
    if (page1.ok) {
      expect(page1.mimeType).toBe('image/png');
      expect(page1.sourceMimeType).toBe('application/pdf');
      expect(page1.page).toBe(1);
      expect(page1.pageCount).toBe(2);
      expect(page1.bytes).toEqual(new Uint8Array([137, 80, 78, 71, 1]));
    }

    const outOfRange = await readInboxImage(
      store,
      '0.Inbox/scan.pdf',
      { page: 3 },
      fakeRenderer,
    );
    expect(outOfRange.ok).toBe(false);

    let readBytesCalled = false;
    const oversizedPdfStore = {
      ...store,
      fileSize: async () => 26 * 1024 * 1024,
      readBytes: async (p: string) => {
        readBytesCalled = true;
        return store.readBytes(p);
      },
    };
    const tooBigPdf = await readInboxImage(
      oversizedPdfStore,
      '0.Inbox/scan.pdf',
      {},
      fakeRenderer,
    );
    expect(tooBigPdf.ok).toBe(false);
    expect(readBytesCalled).toBe(false);

    const rawPage2 = await readRawImage(
      store,
      '0.Inbox/scan.pdf',
      2,
      fakeRenderer,
    );
    expect(rawPage2).toEqual({
      bytes: new Uint8Array([137, 80, 78, 71, 2]),
      contentType: 'image/png',
    });
    expect(
      await readRawImage(
        store,
        '3.Resources/0.Raw/Books/Author/Book/e-book.pdf',
        1,
        fakeRenderer,
      ),
    ).toBeNull();

    const notes = await scanVault(store, simpleParser);
    const plan = planArchiveHandwritten(
      tree,
      notes,
      {
        date: '2026-12-27',
        pages: ['0.Inbox/scan.pdf', '0.Inbox/extra.jpg'],
        transcription: 'Two PDF pages plus one photo.',
      },
      new Map([['0.Inbox/scan.pdf', 2]]),
    );
    expect(plan.errors).toEqual([]);
    expect(plan.collisions).toEqual([]);
    expect(plan.moves).toEqual([
      {
        from: '0.Inbox/scan.pdf',
        to: '3.Resources/0.Raw/Handwritten/2026-12-27/p1.png',
        pageName: 'p1.png',
        sourcePage: 1,
      },
      {
        from: '0.Inbox/scan.pdf',
        to: '3.Resources/0.Raw/Handwritten/2026-12-27/p2.png',
        pageName: 'p2.png',
        sourcePage: 2,
      },
      {
        from: '0.Inbox/extra.jpg',
        to: '3.Resources/0.Raw/Handwritten/2026-12-27/p3.jpg',
        pageName: 'p3.jpg',
      },
    ]);
    expect(plan.previewMarkdown).toContain('![Page 1](p1.png)');
    expect(plan.previewMarkdown).toContain('![Page 2](p2.png)');
    expect(plan.previewMarkdown).toContain('![Page 3](p3.jpg)');

    await executeArchiveHandwritten(store, plan, fakeRenderer);
    expect(await store.exists('0.Inbox/scan.pdf')).toBe(false);
    expect(await store.exists('0.Inbox/extra.jpg')).toBe(false);
    expect(
      await store.readBytes('3.Resources/0.Raw/Handwritten/2026-12-27/p1.png'),
    ).toEqual(new Uint8Array([137, 80, 78, 71, 1]));
    expect(
      await store.readBytes('3.Resources/0.Raw/Handwritten/2026-12-27/p2.png'),
    ).toEqual(new Uint8Array([137, 80, 78, 71, 2]));
    expect(
      await store.exists('3.Resources/0.Raw/Handwritten/2026-12-27/p3.jpg'),
    ).toBe(true);
    expect(
      await store.exists('3.Resources/0.Raw/Handwritten/2026-12-27/note.md'),
    ).toBe(true);

    const treeAfter = await loadTree(store, simpleParser);
    const notesAfter = await scanVault(store, simpleParser);
    const rawItems = listRaw(treeAfter, notesAfter);
    expect(rawItems.some((r) => r.path.includes('Handwritten'))).toBe(false);
    expect(rawItems.some((r) => r.path.endsWith('e-book.pdf'))).toBe(true);
  });
});
