import type { Vault } from '@ai-coach/vault-application';
import { createVaultViewServer, listenOnLoopback } from '../view.js';
import { buildObsidianOpenUri } from './obsidian-route.js';

describe('open-obsidian HTTP route', () => {
  it('builds a properly encoded obsidian:// URI from vault root and note path', () => {
    expect(
      buildObsidianOpenUri(
        '/home/user/Documents/Obsidian Vault',
        '3.Resources/0.Raw/Books/Book/01 Intro#Page 5',
      ),
    ).toBe(
      'obsidian://open?vault=Obsidian%20Vault&file=3.Resources%2F0.Raw%2FBooks%2FBook%2F01%20Intro%23Page%205',
    );
  });

  it('validates token and note, launches obsidian:// URI, and reports missing handler errors', async () => {
    const vault = {
      root: '/home/user/Obsidian Vault',
    } as unknown as Vault;
    const openObsidian = vi
      .fn()
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({
        ok: false,
        error: 'No obsidian:// protocol handler is registered on Linux.',
      });

    const server = createVaultViewServer(vault, {
      token: 'test-token',
      openObsidian,
    });
    const baseUrl = await listenOnLoopback(server, 0);
    try {
      const forbidden = await fetch(`${baseUrl}api/open-obsidian`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ note: 'Note.md' }),
      });
      expect(forbidden.status).toBe(403);

      const badRequest = await fetch(`${baseUrl}api/open-obsidian`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vault-token': 'test-token',
        },
        body: JSON.stringify({ note: '   ' }),
      });
      expect(badRequest.status).toBe(400);

      const okRes = await fetch(`${baseUrl}api/open-obsidian`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vault-token': 'test-token',
        },
        body: JSON.stringify({ note: '3.Resources/Chapter 1#Page 5' }),
      });
      expect(okRes.status).toBe(200);
      const okJson = await okRes.json();
      expect(okJson).toEqual({
        opened: true,
        uri: 'obsidian://open?vault=Obsidian%20Vault&file=3.Resources%2FChapter%201%23Page%205',
      });
      expect(openObsidian).toHaveBeenCalledWith(
        'obsidian://open?vault=Obsidian%20Vault&file=3.Resources%2FChapter%201%23Page%205',
      );

      const missingRes = await fetch(`${baseUrl}api/open-obsidian`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-vault-token': 'test-token',
        },
        body: JSON.stringify({ note: '3.Resources/Chapter 1#Page 5' }),
      });
      expect(missingRes.status).toBe(200);
      const missingJson = await missingRes.json();
      expect(missingJson).toEqual({
        opened: false,
        uri: 'obsidian://open?vault=Obsidian%20Vault&file=3.Resources%2FChapter%201%23Page%205',
        error: 'No obsidian:// protocol handler is registered on Linux.',
      });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
