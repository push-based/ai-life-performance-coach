import { renderPdfPages } from './pdf-page-renderer.js';

const PNG_MAGIC = [137, 80, 78, 71];

function buildMinimalPdf(pageCount: number): Uint8Array {
  const objects: string[] = [];
  const kids: string[] = [];
  for (let i = 0; i < pageCount; i++) {
    const pageObjNum = 3 + i * 2;
    const contentObjNum = pageObjNum + 1;
    kids.push(`${pageObjNum} 0 R`);
    const shade = ((i + 1) * 0.25).toFixed(2);
    const stream = `${shade} 0.3 0.6 rg 10 10 80 80 re f\n`;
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

describe('renderPdfPages', () => {
  it('returns page count without rasterizing when countOnly is true', async () => {
    const pdf = buildMinimalPdf(3);
    const info = await renderPdfPages(pdf, { countOnly: true });
    expect(info.pageCount).toBe(3);
    expect(info.pages).toEqual([]);
  });

  it('rasterizes a single requested page into valid PNG bytes', async () => {
    const pdf = buildMinimalPdf(2);
    const info = await renderPdfPages(pdf, { page: 2, scale: 1 });
    expect(info.pageCount).toBe(2);
    expect(info.pages).toHaveLength(1);
    expect(info.pages[0].page).toBe(2);
    expect(info.pages[0].width).toBe(100);
    expect(info.pages[0].height).toBe(120);
    expect(Array.from(info.pages[0].bytes.subarray(0, 4))).toEqual(PNG_MAGIC);
  });

  it('rasterizes all pages in order when page is omitted', async () => {
    const pdf = buildMinimalPdf(2);
    const info = await renderPdfPages(pdf, { scale: 1 });
    expect(info.pageCount).toBe(2);
    expect(info.pages.map((p) => p.page)).toEqual([1, 2]);
    for (const p of info.pages) {
      expect(Array.from(p.bytes.subarray(0, 4))).toEqual(PNG_MAGIC);
    }
  });

  it('returns empty pages when requested page is out of range', async () => {
    const pdf = buildMinimalPdf(1);
    const high = await renderPdfPages(pdf, { page: 5 });
    expect(high.pageCount).toBe(1);
    expect(high.pages).toEqual([]);

    const zero = await renderPdfPages(pdf, { page: 0 });
    expect(zero.pageCount).toBe(1);
    expect(zero.pages).toEqual([]);
  });
});
