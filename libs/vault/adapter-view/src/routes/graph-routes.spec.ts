import type { Vault } from '@ai-coach/vault-application';
import { createVaultViewServer, listenOnLoopback } from '../view.js';

describe('vault-asset HTTP route', () => {
  it('serves vault book assets with their content type and returns 404 when missing', async () => {
    const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const vault = {
      readAsset: async (path: string) =>
        path === '3.Resources/0.Raw/Books/Ada/Book/assets/page-01-1.png'
          ? { bytes: png, contentType: 'image/png' }
          : null,
    } as unknown as Vault;

    const server = createVaultViewServer(vault, { token: 'test-token' });
    const baseUrl = await listenOnLoopback(server, 0);
    try {
      const ok = await fetch(
        `${baseUrl}vault-asset?path=${encodeURIComponent('3.Resources/0.Raw/Books/Ada/Book/assets/page-01-1.png')}`,
      );
      expect(ok.status).toBe(200);
      expect(ok.headers.get('content-type')).toBe('image/png');
      expect(ok.headers.get('x-content-type-options')).toBe('nosniff');
      expect(new Uint8Array(await ok.arrayBuffer())).toEqual(png);

      const missing = await fetch(
        `${baseUrl}vault-asset?path=${encodeURIComponent('3.Resources/0.Raw/Books/Ada/Book/assets/missing.png')}`,
      );
      expect(missing.status).toBe(404);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
