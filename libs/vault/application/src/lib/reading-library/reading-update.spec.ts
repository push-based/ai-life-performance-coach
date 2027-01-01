import {
  type FrontmatterParser,
  noteFromContent,
  VaultTree,
} from '@askesis/vault-domain';
import type { NoteStore } from '../ports/note-store.js';
import { setFrontmatter } from '../shared/frontmatter.js';
import { createVault } from '../vault/create-vault.js';
import { planReadingOperationalUpdate } from './reading-update.js';

const parse: FrontmatterParser = (content) => {
  const end = content.indexOf('\n---', 4);
  if (!content.startsWith('---\n') || end < 0) return { data: {}, content };
  const data: Record<string, unknown> = {};
  const lines = content.slice(4, end).split('\n');
  let activeListKey: string | null = null;
  for (const line of lines) {
    if (!line.trim()) continue;
    const listItem = line.match(/^\s+-\s+(.*)$/);
    if (listItem && activeListKey) {
      (data[activeListKey] as string[]).push(
        listItem[1].trim().replace(/^"|"$/g, ''),
      );
      continue;
    }
    const m = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!m) continue;
    const key = m[1];
    const raw = m[2].trim();
    if (raw === '') {
      data[key] = [];
      activeListKey = key;
    } else if (raw === '[]') {
      data[key] = [];
      activeListKey = null;
    } else if (raw === 'true' || raw === 'false') {
      data[key] = raw === 'true';
      activeListKey = null;
    } else if (/^-?\d+$/.test(raw)) {
      data[key] = Number(raw);
      activeListKey = null;
    } else {
      data[key] = raw.replace(/^"|"$/g, '');
      activeListKey = null;
    }
  }
  return { data, content: content.slice(end + 4) };
};

function memoryStore(initial: Record<string, string>): NoteStore {
  const files = new Map<string, string>(Object.entries(initial));
  return {
    root: '/vault',
    separator: '/',
    list: async (dir: string) => {
      const prefix = dir ? `${dir.replace(/\/+$/, '')}/` : '';
      const entries = new Map<string, 'file' | 'dir'>();
      for (const path of files.keys()) {
        if (!path.startsWith(prefix)) continue;
        const rest = path.slice(prefix.length);
        const slash = rest.indexOf('/');
        if (slash === -1) {
          entries.set(rest, 'file');
        } else {
          entries.set(rest.slice(0, slash), 'dir');
        }
      }
      return [...entries.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([name, kind]) => ({ name, kind }));
    },
    exists: async (p) => files.has(p),
    isDir: async (p) => {
      const prefix = `${p.replace(/\/+$/, '')}/`;
      return [...files.keys()].some((k) => k.startsWith(prefix));
    },
    readText: async (p) => {
      const v = files.get(p);
      if (v === undefined) throw new Error(`missing ${p}`);
      return v;
    },
    writeText: async (p, content) => {
      files.set(p, content);
    },
    readBytes: async () => new Uint8Array(),
    writeBytes: async () => undefined,
    replaceText: async (p, text) => {
      files.set(p, text);
    },
    makeDir: async () => undefined,
    moveFile: async (from, to) => {
      const v = files.get(from);
      if (v !== undefined) {
        files.set(to, v);
        files.delete(from);
      }
    },
    moveDir: async () => undefined,
    copyFile: async (from, to) => {
      const v = files.get(from);
      if (v !== undefined) files.set(to, v);
    },
    deleteFile: async (p) => {
      files.delete(p);
    },
    removeEmptyDirs: async () => undefined,
  };
}

const BOOK_PATH = '2.Areas/Reading/Library/DDIA.md';
const BOOK_CONTENT = [
  '---',
  'title: "DDIA"',
  'type: "reading"',
  'author: "Martin Kleppmann"',
  'track: "growth"',
  'format: "book"',
  'status: "reading"',
  'custom_meta: "preserve-me"',
  'current_page: 120',
  'total_pages: 616',
  'distill_candidate: false',
  'updated: "2026-01-01"',
  '---',
  '',
  '# DDIA',
  '',
  'My handwritten body notes stay untouched.',
  '',
].join('\n');

describe('planReadingOperationalUpdate', () => {
  it('updates whitelisted fields, preserves body and custom keys, and defaults finished_year on read', () => {
    const tree = new VaultTree(
      [{ path: BOOK_PATH, kind: 'file', text: BOOK_CONTENT }],
      parse,
    );
    const notes = [noteFromContent(BOOK_PATH, BOOK_CONTENT, parse)];

    const plan = planReadingOperationalUpdate(
      tree,
      notes,
      BOOK_PATH,
      {
        status: 'read',
        currentPage: 616,
        rating: 5,
        distillCandidate: true,
      },
      '2026-06-15',
    );

    expect(plan.errors).toEqual([]);
    expect(plan.changed).toBe(true);
    const written = plan.writes[BOOK_PATH];
    expect(written).toContain('status: read');
    expect(written).toContain('current_page: 616');
    expect(written).toContain('rating: 5');
    expect(written).toContain('distill_candidate: true');
    expect(written).toContain('finished_year: 2026');
    expect(written).toContain('updated: 2026-06-15');
    expect(written).toContain('custom_meta: "preserve-me"');
    expect(written).toContain('My handwritten body notes stay untouched.');
  });

  it('rejects unsupported keys and currentPage > totalPages against merged values', () => {
    const tree = new VaultTree(
      [{ path: BOOK_PATH, kind: 'file', text: BOOK_CONTENT }],
      parse,
    );
    const notes = [noteFromContent(BOOK_PATH, BOOK_CONTENT, parse)];

    const badField = planReadingOperationalUpdate(
      tree,
      notes,
      BOOK_PATH,
      { author: 'Nope' } as unknown as Record<string, unknown>,
      '2026-06-15',
    );
    expect(badField.errors).toContain('unsupported field "author"');

    const overPages = planReadingOperationalUpdate(
      tree,
      notes,
      BOOK_PATH,
      { currentPage: 700 },
      '2026-06-15',
    );
    expect(overPages.errors).toContain('currentPage cannot exceed totalPages');

    const shrinkTotal = planReadingOperationalUpdate(
      tree,
      notes,
      BOOK_PATH,
      { totalPages: 100 },
      '2026-06-15',
    );
    expect(shrinkTotal.errors).toContain(
      'currentPage cannot exceed totalPages',
    );
  });

  it('returns changed: false on valid no-op and allows reading statuses in setFrontmatter', () => {
    const tree = new VaultTree(
      [{ path: BOOK_PATH, kind: 'file', text: BOOK_CONTENT }],
      parse,
    );
    const notes = [noteFromContent(BOOK_PATH, BOOK_CONTENT, parse)];

    const noop = planReadingOperationalUpdate(
      tree,
      notes,
      BOOK_PATH,
      { status: 'reading', currentPage: 120 },
      '2026-06-15',
    );
    expect(noop.errors).toEqual([]);
    expect(noop.changed).toBe(false);

    const fmPlan = setFrontmatter(tree, notes, BOOK_PATH, { status: 'paused' });
    expect(fmPlan.errors).toEqual([]);
    expect(fmPlan.writes[BOOK_PATH]).toContain('status: paused');
  });
});

describe('vault reading-library v2 slice', () => {
  const mkVault = (files: Record<string, string>) => {
    const store = memoryStore(files);
    const digest = (text: string) => {
      let hash = 2166136261;
      for (let i = 0; i < text.length; i += 1) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      return (hash >>> 0).toString(16).padStart(12, '0');
    };
    return {
      store,
      vault: createVault(
        {
          store,
          frontmatter: parse,
          readPdf: async () => ({
            title: '',
            author: '',
            pages: [],
            outline: [],
          }),
          rank: async () => new Map(),
          digest,
          randomHex: () => 'abcd',
        },
        { now: () => new Date('2026-06-15T10:00:00Z') },
      ),
    };
  };

  it('exposes version & analytics in readingLibraryView and persists updateReadingItem with 409 conflict checks', async () => {
    const { store, vault } = mkVault({ [BOOK_PATH]: BOOK_CONTENT });
    const view = await vault.readingLibraryView();
    expect(view.items).toHaveLength(1);
    expect(view.items[0].version).toHaveLength(12);
    expect(view.analytics.overall.pagesInProgress).toBe(120);

    const noop = await vault.updateReadingItem(
      BOOK_PATH,
      view.items[0].version,
      {
        status: 'reading',
      },
    );
    expect(noop.ok).toBe(true);

    const updated = await vault.updateReadingItem(
      BOOK_PATH,
      view.items[0].version,
      { status: 'read', currentPage: 616, rating: 5, distillCandidate: true },
    );
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.item.status).toBe('read');
      expect(updated.item.finishedYear).toBe(2026);
      expect(updated.item.version).not.toBe(view.items[0].version);
      expect(updated.analytics.overall.finishedCount).toBe(1);
      expect(updated.analytics.overall.pagesFinished).toBe(616);
    }

    const stale = await vault.updateReadingItem(
      BOOK_PATH,
      view.items[0].version,
      { rating: 3 },
    );
    expect(stale.ok).toBe(false);
    if (!stale.ok) {
      expect(stale.status).toBe(409);
      expect(stale.latest?.rating).toBe(5);
    }

    const missing = await vault.updateReadingItem(
      '2.Areas/Reading/Library/Missing.md',
      '000000000000',
      { rating: 4 },
    );
    expect(missing).toMatchObject({ ok: false, status: 404 });

    const persisted = await store.readText(BOOK_PATH);
    expect(persisted).toContain('My handwritten body notes stay untouched.');
  });

  it('returns 404 when the note is deleted externally before write', async () => {
    const { store, vault } = mkVault({ [BOOK_PATH]: BOOK_CONTENT });
    const view = await vault.readingLibraryView();
    const version = view.items[0].version;
    const origReadText = store.readText.bind(store);
    let reads = 0;
    store.readText = async (p: string) => {
      reads += 1;
      if (p === BOOK_PATH && reads >= 2) {
        throw new Error('ENOENT');
      }
      return origReadText(p);
    };

    const res = await vault.updateReadingItem(BOOK_PATH, version, {
      rating: 5,
    });
    expect(res).toEqual({
      ok: false,
      status: 404,
      error: 'Reading note no longer exists on disk',
    });
  });

  it('previews and executes importReading and computes readingAnalytics', async () => {
    const { vault } = mkVault({ [BOOK_PATH]: BOOK_CONTENT });
    const preview = await vault.importReading(
      {
        format: 'json',
        records: [
          {
            title: 'Dune',
            author: 'Frank Herbert',
            shelf: 'Przeczytane',
            categories: ['fantastyka'],
            rating: 10,
            ratingScale: 10,
            totalPages: 688,
            finishedYear: 2025,
          },
        ],
      },
      false,
    );
    expect(preview.executed).toBe(false);
    expect(preview.toCreate).toHaveLength(1);

    const applied = await vault.importReading(
      {
        format: 'json',
        records: [
          {
            title: 'Dune',
            author: 'Frank Herbert',
            shelf: 'Przeczytane',
            categories: ['fantastyka'],
            rating: 10,
            ratingScale: 10,
            totalPages: 688,
            finishedYear: 2025,
          },
        ],
      },
      true,
      preview.versions,
    );
    expect(applied.executed).toBe(true);

    const analytics = await vault.readingAnalytics(2025);
    expect(analytics.selectedYear?.finishedCount).toBe(1);
    expect(analytics.selectedYear?.pagesFinished).toBe(688);
    expect(analytics.overall.pagesInProgress).toBe(120);
  });
});
