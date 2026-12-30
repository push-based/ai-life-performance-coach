import type { Vault } from '@askesis/vault-application';
import {
  handwrittenMimeType,
  inboxMediaMimeType,
  inboxUploadCandidateName,
  isInboxPdfPath,
  isRawReadableImagePath,
  MAX_HANDWRITTEN_IMAGE_BYTES,
  maxHandwrittenUploadBytes,
  validateInboxUploadFilename,
} from '@askesis/vault-domain';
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
      readRawImage: async (rel: string, page = 1) => {
        if (!isRawReadableImagePath(rel)) return null;
        if (isInboxPdfPath(rel)) {
          if (rel !== '0.Inbox/scan.pdf' || page < 1 || page > 2) return null;
          return {
            bytes: new Uint8Array([137, 80, 78, 71, page]),
            contentType: 'image/png',
          };
        }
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

      const okPdfPage2 = await fetch(
        `${baseUrl}raw-image?path=${encodeURIComponent('0.Inbox/scan.pdf')}&page=2`,
      );
      expect(okPdfPage2.status).toBe(200);
      expect(okPdfPage2.headers.get('content-type')).toBe('image/png');
      expect(new Uint8Array(await okPdfPage2.arrayBuffer())).toEqual(
        new Uint8Array([137, 80, 78, 71, 2]),
      );

      const badPdfPage = await fetch(
        `${baseUrl}raw-image?path=${encodeURIComponent('0.Inbox/scan.pdf')}&page=0`,
      );
      expect(badPdfPage.status).toBe(400);

      const blockedPaths = [
        '../etc/passwd',
        '0.Inbox/../Askesis/privacy.md',
        '0.Inbox/.hidden.png',
        '0.Inbox/bad.svg',
        'Askesis/privacy.md',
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

  it('uploads inbox images via POST /api/raw-upload with token, whitelist, collision, traversal, and size guards', async () => {
    const stored = new Map<string, Uint8Array>();

    const vault = {
      root: '/tmp/my-vault',
      saveInboxImage: async (rawFilename: string, bytes: Uint8Array) => {
        const valid = validateInboxUploadFilename(rawFilename);
        if (!valid) {
          return {
            ok: false as const,
            status: 400 as const,
            error: 'invalid filename',
          };
        }
        const mimeType = inboxMediaMimeType(valid);
        if (!mimeType) {
          return {
            ok: false as const,
            status: 400 as const,
            error: 'unsupported format',
          };
        }
        if (bytes.byteLength === 0) {
          return {
            ok: false as const,
            status: 400 as const,
            error: 'empty file',
          };
        }
        const limit = maxHandwrittenUploadBytes(valid);
        if (bytes.byteLength > limit) {
          return {
            ok: false as const,
            status: 413 as const,
            error: 'exceeds upload limit',
          };
        }
        for (let attempt = 1; attempt <= 99; attempt++) {
          const name = inboxUploadCandidateName(valid, attempt);
          const path = `0.Inbox/${name}`;
          if (stored.has(path)) continue;
          stored.set(path, new Uint8Array(bytes));
          return {
            ok: true as const,
            item: {
              path,
              name,
              mimeType,
              sizeBytes: bytes.byteLength,
            },
          };
        }
        return { ok: false as const, status: 400 as const, error: 'full' };
      },
    } as unknown as Vault;

    const server = createVaultViewServer(vault, { token: 'secret-token' });
    const baseUrl = await listenOnLoopback(server, 0);
    try {
      const payload = Buffer.from([137, 80, 78, 71]).toString('base64');

      const noToken = await fetch(`${baseUrl}api/raw-upload`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ filename: 'note.png', dataBase64: payload }),
      });
      expect(noToken.status).toBe(403);

      const badOrigin = await fetch(`${baseUrl}api/raw-upload`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vault-token': 'secret-token',
          origin: 'https://evil.example',
        },
        body: JSON.stringify({ filename: 'note.png', dataBase64: payload }),
      });
      expect(badOrigin.status).toBe(403);

      const ok1 = await fetch(`${baseUrl}api/raw-upload`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vault-token': 'secret-token',
        },
        body: JSON.stringify({
          filename: 'note.png',
          dataBase64: `data:image/png;base64,${payload}`,
        }),
      });
      expect(ok1.status).toBe(201);
      const body1 = (await ok1.json()) as {
        item: {
          path: string;
          name: string;
          mimeType: string;
          sizeBytes: number;
        };
      };
      expect(body1.item).toEqual({
        path: '0.Inbox/note.png',
        name: 'note.png',
        mimeType: 'image/png',
        sizeBytes: 4,
      });

      const ok2 = await fetch(`${baseUrl}api/raw-upload`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vault-token': 'secret-token',
        },
        body: JSON.stringify({ filename: 'note.png', dataBase64: payload }),
      });
      expect(ok2.status).toBe(201);
      const body2 = (await ok2.json()) as {
        item: { path: string; name: string };
      };
      expect(body2.item.path).toBe('0.Inbox/note-2.png');

      const traversal = await fetch(`${baseUrl}api/raw-upload`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vault-token': 'secret-token',
        },
        body: JSON.stringify({
          filename: '../escape.png',
          dataBase64: payload,
        }),
      });
      expect(traversal.status).toBe(400);

      const pdfOk = await fetch(`${baseUrl}api/raw-upload`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vault-token': 'secret-token',
        },
        body: JSON.stringify({
          filename: 'scan.pdf',
          dataBase64: `data:application/pdf;base64,${payload}`,
        }),
      });
      expect(pdfOk.status).toBe(201);
      const pdfBody = (await pdfOk.json()) as {
        item: { path: string; mimeType: string };
      };
      expect(pdfBody.item.path).toBe('0.Inbox/scan.pdf');
      expect(pdfBody.item.mimeType).toBe('application/pdf');

      const badExt = await fetch(`${baseUrl}api/raw-upload`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vault-token': 'secret-token',
        },
        body: JSON.stringify({ filename: 'vector.svg', dataBase64: payload }),
      });
      expect(badExt.status).toBe(400);

      const badBase64 = await fetch(`${baseUrl}api/raw-upload`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vault-token': 'secret-token',
        },
        body: JSON.stringify({
          filename: 'note.png',
          dataBase64: '!!!not-b64',
        }),
      });
      expect(badBase64.status).toBe(400);

      const tooBig = await fetch(`${baseUrl}api/raw-upload`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vault-token': 'secret-token',
        },
        body: JSON.stringify({
          filename: 'huge.png',
          dataBase64: Buffer.alloc(MAX_HANDWRITTEN_IMAGE_BYTES + 1).toString(
            'base64',
          ),
        }),
      });
      expect(tooBig.status).toBe(413);
    } finally {
      server.close();
    }
  });
});
