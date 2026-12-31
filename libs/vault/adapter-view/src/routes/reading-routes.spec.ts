import type { ReadingLibraryView, Vault } from '@askesis/vault-application';
import { createVaultViewServer, listenOnLoopback } from '../view.js';
import { handleStaticAssetRoute } from './static-assets.js';
import type { RouteContext } from '../http-helpers.js';

describe('reading HTTP route', () => {
  it('serves /reading.json with vaultName and reading library view payload', async () => {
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
      items: [],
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
      expect(body.items).toEqual([]);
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
