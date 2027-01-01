import type {
  ReadingItemSummary,
  ReadingLibraryView,
  ReadingOperationalUpdateResult,
  Vault,
} from '@askesis/vault-application';
import type { ReadingAnalytics } from '@askesis/vault-domain';
import { createVaultViewServer, listenOnLoopback } from '../view.js';
import { handleStaticAssetRoute } from './static-assets.js';
import type { RouteContext } from '../http-helpers.js';

const EMPTY_ANALYTICS: ReadingAnalytics = {
  overall: {
    finishedCount: 0,
    byFormat: { book: 0, article: 0, comic: 0 },
    byTrack: { growth: 0, fun: 0 },
    growthRatio: null,
    pagesFinished: 0,
    pagesInProgress: 0,
    averageRating: null,
    ratedCount: 0,
    categoryBreakdown: [],
    distillCandidates: 0,
    distillConverted: 0,
  },
  byYear: [],
  selectedYear: null,
};

const SAMPLE_ITEM: ReadingItemSummary = {
  path: '2.Areas/Reading/Library/Dune.md',
  version: 'abc123def456',
  title: 'Dune',
  author: 'Frank Herbert',
  track: 'fun',
  format: 'book',
  status: 'reading',
  categories: ['Sci-Fi'],
  targetYear: 2026,
  finishedYear: null,
  rating: 4,
  currentPage: 120,
  totalPages: 600,
  progressPercent: 20,
  url: null,
  estimatedMinutes: null,
  distillCandidate: false,
  rawSource: null,
  linkedSkills: [],
  linkedAreas: [],
  linkedGoals: [],
  concepts: [],
  expressions: [],
  takeaways: '',
  inGraph: false,
};

describe('reading HTTP routes', () => {
  it('serves /reading.json with vaultName, item version, and analytics payload', async () => {
    const view: ReadingLibraryView = {
      generatedAt: '2026-12-31T12:00:00.000Z',
      profile: {
        path: '2.Areas/Reading/Profile.md',
        area: 'Reading',
        weeklyCapacityHours: 5,
        focusHorizon: '2026 · 24 books',
        priorities: ['Distributed Systems', 'Sci-Fi'],
        preferences: ['Alternating growth and fun'],
        preferredPlatforms: ['EPUB', 'Print'],
        updated: '2026-12-31',
        body: 'Balance deep systems books with fiction.',
      },
      items: [SAMPLE_ITEM],
      analytics: EMPTY_ANALYTICS,
    };
    const vault = {
      root: '/tmp/my-life-vault',
      readingLibraryView: async () => view,
    } as unknown as Vault;

    const server = createVaultViewServer(vault, { token: 'test-token' });
    const baseUrl = await listenOnLoopback(server, 0);
    try {
      const res = await fetch(`${baseUrl}reading.json`);
      expect(res.status).toBe(200);
      const body = (await res.json()) as ReadingLibraryView & {
        vaultName: string;
      };
      expect(body.vaultName).toBe('my-life-vault');
      expect(body.profile?.focusHorizon).toBe('2026 · 24 books');
      expect(body.items[0].version).toBe('abc123def456');
      expect(body.analytics.overall.finishedCount).toBe(0);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('handles POST /api/reading-update with 200, 400, 403, 404, and 409 responses', async () => {
    let nextResult: ReadingOperationalUpdateResult = {
      ok: true,
      item: { ...SAMPLE_ITEM, version: 'next99999999', rating: 5 },
      analytics: EMPTY_ANALYTICS,
    };
    const vault = {
      root: '/tmp/my-life-vault',
      updateReadingItem: async () => nextResult,
    } as unknown as Vault;

    const server = createVaultViewServer(vault, { token: 'test-token' });
    const baseUrl = await listenOnLoopback(server, 0);
    try {
      const noToken = await fetch(`${baseUrl}api/reading-update`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          path: SAMPLE_ITEM.path,
          version: SAMPLE_ITEM.version,
          patch: { rating: 5 },
        }),
      });
      expect(noToken.status).toBe(403);

      const badOrigin = await fetch(`${baseUrl}api/reading-update`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vault-token': 'test-token',
          origin: 'http://evil.example.com',
        },
        body: JSON.stringify({
          path: SAMPLE_ITEM.path,
          version: SAMPLE_ITEM.version,
          patch: { rating: 5 },
        }),
      });
      expect(badOrigin.status).toBe(403);

      const badPayload = await fetch(`${baseUrl}api/reading-update`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vault-token': 'test-token',
        },
        body: JSON.stringify({ path: '', version: 'abc', patch: {} }),
      });
      expect(badPayload.status).toBe(400);

      const okRes = await fetch(`${baseUrl}api/reading-update`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vault-token': 'test-token',
        },
        body: JSON.stringify({
          path: SAMPLE_ITEM.path,
          version: SAMPLE_ITEM.version,
          patch: { rating: 5 },
        }),
      });
      expect(okRes.status).toBe(200);
      const okJson = (await okRes.json()) as {
        item: ReadingItemSummary;
        analytics: ReadingAnalytics;
      };
      expect(okJson.item.rating).toBe(5);
      expect(okJson.analytics).toEqual(EMPTY_ANALYTICS);

      nextResult = {
        ok: false,
        status: 404,
        error: 'missing reading item',
      };
      const notFound = await fetch(`${baseUrl}api/reading-update`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vault-token': 'test-token',
        },
        body: JSON.stringify({
          path: '2.Areas/Reading/Library/Missing.md',
          version: 'abc',
          patch: { rating: 4 },
        }),
      });
      expect(notFound.status).toBe(404);

      nextResult = {
        ok: false,
        status: 409,
        error: 'stale version',
        latest: { ...SAMPLE_ITEM, version: 'fresh1234567', rating: 5 },
      };
      const conflict = await fetch(`${baseUrl}api/reading-update`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vault-token': 'test-token',
        },
        body: JSON.stringify({
          path: SAMPLE_ITEM.path,
          version: 'old000000000',
          patch: { rating: 3 },
        }),
      });
      expect(conflict.status).toBe(409);
      const conflictJson = (await conflict.json()) as {
        error: string;
        latest: ReadingItemSummary;
      };
      expect(conflictJson.error).toBe('stale version');
      expect(conflictJson.latest.version).toBe('fresh1234567');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('recognizes /reading and /app/reading as SPA routes', () => {
    for (const path of ['/reading', '/app/reading']) {
      let sent = false;
      const handled = handleStaticAssetRoute({
        path,
        token: 'tok',
        send: () => {
          sent = true;
        },
      } as unknown as RouteContext);
      expect(handled).toBe(true);
      expect(sent).toBe(true);
    }
  });
});
