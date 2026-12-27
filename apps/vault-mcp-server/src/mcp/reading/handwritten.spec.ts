import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { composeVault } from '../../compose.js';
import { createVaultTools } from '../registry.js';
import { profileAllows } from '../profiles.js';

function textOf(
  content: Array<{ type: string; text?: string }>,
  index = 0,
): string {
  const item = content[index];
  if (!item || item.type !== 'text' || typeof item.text !== 'string') {
    throw new Error(`expected text content at index ${index}`);
  }
  return item.text;
}

describe('handwritten MCP tools', () => {
  it('exposes handwritten tools and capture in the source profile', () => {
    expect(profileAllows('source', 'list_inbox_images')).toBe(true);
    expect(profileAllows('source', 'read_inbox_image')).toBe(true);
    expect(profileAllows('source', 'archive_handwritten_note')).toBe(true);
    expect(profileAllows('source', 'capture')).toBe(true);
  });

  it('lists, reads as base64 image content, and archives multi-page handwritten notes', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'vault-mcp-hw-'));
    try {
      await mkdir(join(dir, '0.Inbox'), { recursive: true });
      await writeFile(
        join(dir, '0.Inbox', 'page-a.png'),
        Buffer.from([137, 80, 78, 71]),
      );
      await writeFile(
        join(dir, '0.Inbox', 'page-b.jpeg'),
        Buffer.from([255, 216, 255]),
      );

      const vault = composeVault(dir);
      const tools = new Map(createVaultTools(vault).map((t) => [t.name, t]));

      const listRes = await tools.get('list_inbox_images')!.handler({});
      const listed = JSON.parse(textOf(listRes.content)) as { path: string }[];
      expect(listed.map((i) => i.path)).toEqual([
        '0.Inbox/page-a.png',
        '0.Inbox/page-b.jpeg',
      ]);

      const readRes = await tools
        .get('read_inbox_image')!
        .handler({ path: '0.Inbox/page-a.png' });
      expect(readRes.isError).toBeUndefined();
      expect(readRes.content).toHaveLength(2);
      expect(readRes.content[1]).toEqual({
        type: 'image',
        data: Buffer.from([137, 80, 78, 71]).toString('base64'),
        mimeType: 'image/png',
      });

      const badRead = await tools
        .get('read_inbox_image')!
        .handler({ path: '../secret.png' });
      expect(badRead.isError).toBe(true);

      const preview = await tools.get('archive_handwritten_note')!.handler({
        date: '2026-12-26',
        pages: ['0.Inbox/page-a.png', '0.Inbox/page-b.jpeg'],
        transcription: 'Morning handwritten reflection.',
        distilled: ['3.Resources/Concepts/Focus.md'],
        execute: false,
      });
      const previewJson = JSON.parse(textOf(preview.content));
      expect(previewJson.executed).toBe(false);
      expect(previewJson.notePath).toBe(
        '3.Resources/0.Raw/Handwritten/2026-12-26/note.md',
      );

      const executed = await tools.get('archive_handwritten_note')!.handler({
        date: '2026-12-26',
        pages: ['0.Inbox/page-a.png', '0.Inbox/page-b.jpeg'],
        transcription: 'Morning handwritten reflection.',
        distilled: ['3.Resources/Concepts/Focus.md'],
        execute: true,
      });
      const execJson = JSON.parse(textOf(executed.content));
      expect(execJson.executed).toBe(true);

      const afterList = await tools.get('list_inbox_images')!.handler({});
      expect(JSON.parse(textOf(afterList.content))).toEqual([]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
