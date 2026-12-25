import { deflateRawSync } from 'node:zlib';
import { readEpub } from './epub-reader.js';
import { readPdf } from './pdf-reader.js';

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i]!;
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeU16(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = value & 0xff;
  buf[offset + 1] = (value >>> 8) & 0xff;
}

function writeU32(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = value & 0xff;
  buf[offset + 1] = (value >>> 8) & 0xff;
  buf[offset + 2] = (value >>> 16) & 0xff;
  buf[offset + 3] = (value >>> 24) & 0xff;
}

function buildZip(files: Record<string, string | Uint8Array>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const cdParts: Uint8Array[] = [];
  let offset = 0;

  for (const [name, content] of Object.entries(files)) {
    const nameBytes = encoder.encode(name);
    const raw = typeof content === 'string' ? encoder.encode(content) : content;
    const compressed = new Uint8Array(deflateRawSync(raw));
    const crc = crc32(raw);

    const local = new Uint8Array(30 + nameBytes.length + compressed.length);
    writeU32(local, 0, 0x04034b50);
    writeU16(local, 4, 20);
    writeU16(local, 8, 8);
    writeU32(local, 14, crc);
    writeU32(local, 18, compressed.length);
    writeU32(local, 22, raw.length);
    writeU16(local, 26, nameBytes.length);
    local.set(nameBytes, 30);
    local.set(compressed, 30 + nameBytes.length);
    localParts.push(local);

    const cd = new Uint8Array(46 + nameBytes.length);
    writeU32(cd, 0, 0x02014b50);
    writeU16(cd, 4, 20);
    writeU16(cd, 6, 20);
    writeU16(cd, 10, 8);
    writeU32(cd, 16, crc);
    writeU32(cd, 20, compressed.length);
    writeU32(cd, 24, raw.length);
    writeU16(cd, 28, nameBytes.length);
    writeU32(cd, 42, offset);
    cd.set(nameBytes, 46);
    cdParts.push(cd);

    offset += local.length;
  }

  const cdSize = cdParts.reduce((sum, part) => sum + part.length, 0);
  const eocd = new Uint8Array(22);
  writeU32(eocd, 0, 0x06054b50);
  writeU16(eocd, 8, cdParts.length);
  writeU16(eocd, 10, cdParts.length);
  writeU32(eocd, 12, cdSize);
  writeU32(eocd, 16, offset);

  const out = new Uint8Array(offset + cdSize + eocd.length);
  let cursor = 0;
  for (const part of [...localParts, ...cdParts, eocd]) {
    out.set(part, cursor);
    cursor += part.length;
  }
  return out;
}

function sampleEpub(): Uint8Array {
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  return buildZip({
    'META-INF/container.xml': `<?xml version="1.0"?>
      <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
        <rootfiles>
          <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
        </rootfiles>
      </container>`,
    'OEBPS/content.opf': `<?xml version="1.0"?>
      <package version="3.0" xmlns="http://www.idpf.org/2007/opf">
        <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
          <dc:title>Deep Work</dc:title>
          <dc:creator>Cal Newport</dc:creator>
        </metadata>
        <manifest>
          <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
          <item id="ch1" href="ch1.xhtml" media-type="application/xhtml+xml"/>
          <item id="ch2" href="ch2.xhtml" media-type="application/xhtml+xml"/>
          <item id="img1" href="images/fig1.png" media-type="image/png"/>
        </manifest>
        <spine>
          <itemref idref="ch1"/>
          <itemref idref="ch2"/>
        </spine>
      </package>`,
    'OEBPS/nav.xhtml': `<html><body>
      <nav epub:type="toc"><ol>
        <li><a href="ch1.xhtml">Chapter 1: Deep Work Is Valuable</a></li>
        <li><a href="ch2.xhtml">Chapter 2: Deep Work Is Rare</a></li>
      </ol></nav>
    </body></html>`,
    'OEBPS/ch1.xhtml': `<html><body>
      <h1>Deep Work Is Valuable</h1>
      <p>Focus &amp; deliberate practice compound over time.</p>
      <img src="images/fig1.png" alt="Focus curve"/>
    </body></html>`,
    'OEBPS/ch2.xhtml': `<html><body>
      <h1>Deep Work Is Rare</h1>
      <p>Constant inbox checking fragments attention.</p>
    </body></html>`,
    'OEBPS/images/fig1.png': png,
  });
}

describe('readEpub', () => {
  it('extracts metadata, TOC chapters, page text, and embedded images from an EPUB', async () => {
    const parsed = await readEpub(sampleEpub());
    expect(parsed.title).toBe('Deep Work');
    expect(parsed.author).toBe('Cal Newport');
    expect(parsed.outline).toEqual([
      {
        title: 'Chapter 1: Deep Work Is Valuable',
        page: 1,
        part: null,
        isPart: false,
      },
      {
        title: 'Chapter 2: Deep Work Is Rare',
        page: 2,
        part: null,
        isPart: false,
      },
    ]);
    expect(parsed.pages[0]).toContain(
      'Focus & deliberate practice compound over time.',
    );
    expect(parsed.pages[1]).toContain(
      'Constant inbox checking fragments attention.',
    );
    expect(parsed.images).toHaveLength(1);
    expect(parsed.images?.[0]).toMatchObject({
      page: 1,
      index: 1,
      ext: 'png',
      alt: 'Focus curve',
    });
  });

  it('dispatches EPUB ZIP bytes transparently through readPdf', async () => {
    const parsed = await readPdf(sampleEpub());
    expect(parsed.title).toBe('Deep Work');
    expect(parsed.pages).toHaveLength(2);
  });

  it('places images on their exact synthetic page and supports webp and gif', async () => {
    const webp = new Uint8Array([82, 73, 70, 70]);
    const gif = new Uint8Array([71, 73, 70, 56, 57, 97]);
    const longPara = 'A'.repeat(1600);
    const epub = buildZip({
      'META-INF/container.xml': `<?xml version="1.0"?>
        <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
          <rootfiles>
            <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
          </rootfiles>
        </container>`,
      'OEBPS/content.opf': `<?xml version="1.0"?>
        <package version="3.0" xmlns="http://www.idpf.org/2007/opf">
          <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
            <dc:title>Visual Book</dc:title>
            <dc:creator>Ada</dc:creator>
          </metadata>
          <manifest>
            <item id="ch1" href="ch1.xhtml" media-type="application/xhtml+xml"/>
            <item id="img1" href="images/early.webp" media-type="image/webp"/>
            <item id="img2" href="images/late.gif" media-type="image/gif"/>
          </manifest>
          <spine>
            <itemref idref="ch1"/>
          </spine>
        </package>`,
      'OEBPS/ch1.xhtml': `<html><body>
        <h1>Long Chapter</h1>
        <p>${longPara}</p>
        <img src="images/early.webp" alt="Early diagram"/>
        <p>${longPara}</p>
        <p>${longPara}</p>
        <img src="images/late.gif" alt="Late chart"/>
      </body></html>`,
      'OEBPS/images/early.webp': webp,
      'OEBPS/images/late.gif': gif,
    });

    const parsed = await readEpub(epub);
    expect(parsed.pages.length).toBeGreaterThanOrEqual(2);
    expect(parsed.pages.join('\n')).not.toContain('EPUBIMG');
    expect(parsed.images).toHaveLength(2);
    expect(parsed.images?.[0]).toMatchObject({
      page: 1,
      index: 1,
      ext: 'webp',
      alt: 'Early diagram',
    });
    expect(parsed.images?.[1]).toMatchObject({
      page: parsed.pages.length,
      index: 1,
      ext: 'gif',
      alt: 'Late chart',
    });
  });
});
