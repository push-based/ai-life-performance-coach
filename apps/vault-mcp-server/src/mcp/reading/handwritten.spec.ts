import { mkdtemp, rm, writeFile, mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { composeVault } from '../../compose.js';
import { createVaultTools } from '../registry.js';
import { profileAllows } from '../profiles.js';

function buildMinimalPdf(pageCount: number): Uint8Array {
  const objects: string[] = [];
  const kids: string[] = [];
  for (let i = 0; i < pageCount; i++) {
    const pageObjNum = 3 + i * 2;
    const contentObjNum = pageObjNum + 1;
    kids.push(`${pageObjNum} 0 R`);
    const stream = '0.2 0.3 0.6 rg 10 10 80 80 re f\n';
    objects.push(
      `${pageObjNum} 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 100 120]/Contents ${contentObjNum} 0 R>>endobj`,
    );
    objects.push(
      `${contentObjNum} 0 obj<</Length ${stream.length}>>stream\n${stream}endstream\nendobj`,
    );
  }
  const allObjects = [
    '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj',
    `2 0 obj<</Type/Pages/Count ${pageCount}/Kids[${kids.join(' ')}]>>endobj`,
    ...objects,
  ];
  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of allObjects) {
    offsets.push(body.length);
    body += `${obj}\n`;
  }
  const xrefPos = body.length;
  body += `xref\n0 ${allObjects.length + 1}\n`;
  body += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer<</Size ${allObjects.length + 1}/Root 1 0 R>>\nstartxref\n${xrefPos}\n%%EOF`;
  return new TextEncoder().encode(body);
}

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

  it('lists, rasterizes pages of, and archives multi-page scanned PDFs into ordered PNGs', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'vault-mcp-hw-pdf-'));
    try {
      await mkdir(join(dir, '0.Inbox'), { recursive: true });
      await writeFile(join(dir, '0.Inbox', 'scan.pdf'), buildMinimalPdf(2));

      const vault = composeVault(dir);
      const tools = new Map(createVaultTools(vault).map((t) => [t.name, t]));

      const listRes = await tools.get('list_inbox_images')!.handler({});
      const listed = JSON.parse(textOf(listRes.content)) as {
        path: string;
        mimeType: string;
        pageCount?: number;
      }[];
      expect(listed).toHaveLength(1);
      expect(listed[0]?.path).toBe('0.Inbox/scan.pdf');
      expect(listed[0]?.mimeType).toBe('application/pdf');
      expect(listed[0]?.pageCount).toBe(2);

      const page2Res = await tools
        .get('read_inbox_image')!
        .handler({ path: '0.Inbox/scan.pdf', page: 2 });
      expect(page2Res.isError).toBeUndefined();
      expect(page2Res.content).toHaveLength(2);
      const meta = JSON.parse(textOf(page2Res.content)) as {
        mimeType: string;
        sourceMimeType: string;
        page: number;
        pageCount: number;
      };
      expect(meta.mimeType).toBe('image/png');
      expect(meta.sourceMimeType).toBe('application/pdf');
      expect(meta.page).toBe(2);
      expect(meta.pageCount).toBe(2);
      const imgBlock = page2Res.content[1] as {
        type: string;
        mimeType: string;
        data: string;
      };
      expect(imgBlock.type).toBe('image');
      expect(imgBlock.mimeType).toBe('image/png');
      const pngBytes = Buffer.from(imgBlock.data, 'base64');
      expect(Array.from(pngBytes.subarray(0, 4))).toEqual([137, 80, 78, 71]);

      const badPage = await tools
        .get('read_inbox_image')!
        .handler({ path: '0.Inbox/scan.pdf', page: 3 });
      expect(badPage.isError).toBe(true);

      const preview = await tools.get('archive_handwritten_note')!.handler({
        date: '2026-12-27',
        pages: ['0.Inbox/scan.pdf'],
        transcription: 'Scanned two-page handwritten note.',
        execute: false,
      });
      const previewJson = JSON.parse(textOf(preview.content)) as {
        executed: boolean;
        moves: { pageName: string; sourcePage?: number }[];
      };
      expect(previewJson.executed).toBe(false);
      expect(previewJson.moves.map((m) => m.pageName)).toEqual([
        'p1.png',
        'p2.png',
      ]);

      const executed = await tools.get('archive_handwritten_note')!.handler({
        date: '2026-12-27',
        pages: ['0.Inbox/scan.pdf'],
        transcription: 'Scanned two-page handwritten note.',
        execute: true,
      });
      const execJson = JSON.parse(textOf(executed.content)) as {
        executed: boolean;
      };
      expect(execJson.executed).toBe(true);

      const p1 = await readFile(
        join(dir, '3.Resources/0.Raw/Handwritten/2026-12-27/p1.png'),
      );
      const p2 = await readFile(
        join(dir, '3.Resources/0.Raw/Handwritten/2026-12-27/p2.png'),
      );
      expect(Array.from(p1.subarray(0, 4))).toEqual([137, 80, 78, 71]);
      expect(Array.from(p2.subarray(0, 4))).toEqual([137, 80, 78, 71]);

      const afterList = await tools.get('list_inbox_images')!.handler({});
      expect(JSON.parse(textOf(afterList.content))).toEqual([]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
