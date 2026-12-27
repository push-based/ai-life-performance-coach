import type { Vault } from '@ai-coach/vault-application';
import {
  handwrittenMimeType,
  isRawReadableImagePath,
} from '@ai-coach/vault-domain';
import { createVaultViewServer, listenOnLoopback } from '../view.js';

describe('raw view routes', () => {
  it('serves /raw.json and /raw-image while blocking traversal and out-of-scope paths', async () => {
    const files = new Map<string, Uint8Array>([
      [
        '3.Resources/0.Raw/Handwritten/2026-12-26/p1.png',
        new Uint8Array([137, 80, 78, 71]),
      ],
      ['0.Inbox/pending.jpg', new Uint8Array([255, 216, 255])],
      ['0.Inbox/bad.svg', new Uint8Array([60, 115, 118, 103])],
      [
        '3.Resources/0.Raw/Books/Author/Book/cover.png',
        new Uint8Array([1, 2, 3]),
      ],
    ]);

    const vault = {
      root: '/tmp/my-vault',
      rawView: async () => ({
        archived: [
          {
            id: '2026-12-26',
            date: '2026-12-26',
            folder: '3.Resources/0.Raw/Handwritten/2026-12-26',
            notePath: '3.Resources/0.Raw/Handwritten/2026-12-26/note.md',
            title: 'Handwritten Note — 2026-12-26',
            pages: [
              {
                name: 'p1.png',
                path: '3.Resources/0.Raw/Handwritten/2026-12-26/p1.png',
              },
            ],
            transcription: 'Daily notes text.',
            distilledLinks: [
              {
                path: '1.Projects/Meetups/plan.md',
                title: 'Meetups',
                exists: true,
              },
            ],
          },
        ],
        pending: [
          {
            path: '0.Inbox/pending.jpg',
            name: 'pending.jpg',
            mimeType: 'image/jpeg',
            sizeBytes: 3,
          },
        ],
      }),
      readRawImage: async (rel: string) => {
        if (!isRawReadableImagePath(rel)) return null;
        const contentType = handwrittenMimeType(rel);
        const bytes = files.get(rel);
        if (!contentType || !bytes) return null;
        return { bytes, contentType };
      },
    } as unknown as Vault;

    const server = createVaultViewServer(vault, { token: 'test-token' });
    const baseUrl = await listenOnLoopback(server, 0);
    try {
      const res = await fetch(`${baseUrl}raw.json`);
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        vaultName: string;
        archived: { date: string; pages: { path: string }[] }[];
        pending: { path: string }[];
      };
      expect(body.vaultName).toBe('my-vault');
      expect(body.archived).toHaveLength(1);
      expect(body.archived[0]?.date).toBe('2026-12-26');
      expect(body.pending.map((p) => p.path)).toEqual(['0.Inbox/pending.jpg']);

      const okArchived = await fetch(
        `${baseUrl}raw-image?path=${encodeURIComponent('3.Resources/0.Raw/Handwritten/2026-12-26/p1.png')}`,
      );
      expect(okArchived.status).toBe(200);
      expect(okArchived.headers.get('content-type')).toBe('image/png');
      expect(okArchived.headers.get('x-content-type-options')).toBe('nosniff');
      expect(new Uint8Array(await okArchived.arrayBuffer())).toEqual(
        new Uint8Array([137, 80, 78, 71]),
      );

      const okPending = await fetch(
        `${baseUrl}raw-image?path=${encodeURIComponent('0.Inbox/pending.jpg')}`,
      );
      expect(okPending.status).toBe(200);
      expect(okPending.headers.get('content-type')).toBe('image/jpeg');

      const blockedPaths = [
        '../etc/passwd',
        '0.Inbox/../Coach/privacy.md',
        '0.Inbox/.hidden.png',
        '0.Inbox/bad.svg',
        'Coach/privacy.md',
        '3.Resources/0.Raw/Books/Author/Book/cover.png',
        '3.Resources/0.Raw/Handwritten/2026-12-26/note.md',
      ];
      for (const bad of blockedPaths) {
        const r = await fetch(
          `${baseUrl}raw-image?path=${encodeURIComponent(bad)}`,
        );
        expect(r.status).toBe(404);
      }
    } finally {
      server.close();
    }
  });
});
