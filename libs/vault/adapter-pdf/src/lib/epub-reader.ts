import { inflateRawSync } from 'node:zlib';
import { posix } from '@ai-coach/util-path';
import type {
  OutlineEntry,
  PdfImage,
  PdfText,
} from '@ai-coach/vault-application';

const ZIP_LOCAL_SIG = 0x04034b50;
const ZIP_EOCD_SIG = 0x06054b50;
const ZIP_CD_SIG = 0x02014b50;
const TARGET_PAGE_CHARS = 2500;

export function isEpubZip(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

function readU16(buf: Uint8Array, offset: number): number {
  return buf[offset]! | (buf[offset + 1]! << 8);
}

function readU32(buf: Uint8Array, offset: number): number {
  return (
    (buf[offset]! |
      (buf[offset + 1]! << 8) |
      (buf[offset + 2]! << 16) |
      (buf[offset + 3]! << 24)) >>>
    0
  );
}

function unzipEntries(bytes: Uint8Array): Map<string, Uint8Array> {
  let eocd = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (readU32(bytes, i) === ZIP_EOCD_SIG) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('EPUB archive is missing ZIP directory');

  const totalEntries = readU16(bytes, eocd + 10);
  const cdOffset = readU32(bytes, eocd + 16);
  const entries = new Map<string, Uint8Array>();
  const decoder = new TextDecoder('utf-8');

  let pos = cdOffset;
  for (let i = 0; i < totalEntries; i++) {
    if (pos + 46 > bytes.length || readU32(bytes, pos) !== ZIP_CD_SIG) {
      throw new Error('EPUB archive has a malformed ZIP entry');
    }
    const method = readU16(bytes, pos + 10);
    const compSize = readU32(bytes, pos + 20);
    const nameLen = readU16(bytes, pos + 28);
    const extraLen = readU16(bytes, pos + 30);
    const commentLen = readU16(bytes, pos + 32);
    const localOffset = readU32(bytes, pos + 42);
    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;

    if (name.endsWith('/')) continue;
    if (
      localOffset + 30 > bytes.length ||
      readU32(bytes, localOffset) !== ZIP_LOCAL_SIG
    ) {
      throw new Error(`EPUB entry ${name} has an invalid local header`);
    }
    const localNameLen = readU16(bytes, localOffset + 26);
    const localExtraLen = readU16(bytes, localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const raw = bytes.subarray(dataStart, dataStart + compSize);

    if (method === 0) {
      entries.set(name, raw);
    } else if (method === 8) {
      entries.set(name, new Uint8Array(inflateRawSync(raw)));
    }
  }
  return entries;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function attrOf(tag: string, attr: string): string | null {
  const re = new RegExp(`\\b${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const m = re.exec(tag);
  return m ? decodeEntities((m[1] ?? m[2] ?? '').trim()) : null;
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function xhtmlToText(html: string): string {
  const bodyMatch = /<body\b[^>]*>([\s\S]*?)<\/body>/i.exec(html);
  const body = bodyMatch ? bodyMatch[1]! : html;
  const cleaned = body
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|section|article|tr)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');
  return decodeEntities(cleaned)
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractHeadingTitle(html: string): string | null {
  const h = /<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/i.exec(html);
  if (h) {
    const t = stripTags(h[1]!);
    if (t) return t;
  }
  const title = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (title) {
    const t = stripTags(title[1]!);
    if (t) return t;
  }
  return null;
}

function splitIntoPages(text: string): string[] {
  if (!text) return [];
  if (text.length <= TARGET_PAGE_CHARS) return [text];
  const paragraphs = text.split(/\n{2,}/);
  const pages: string[] = [];
  let current = '';
  for (const para of paragraphs) {
    if (current && current.length + para.length + 2 > TARGET_PAGE_CHARS) {
      pages.push(current);
      current = para;
    } else {
      current = current ? `${current}\n\n${para}` : para;
    }
  }
  if (current) pages.push(current);
  return pages;
}

function imageExt(path: string): 'png' | 'jpg' | 'svg' | 'webp' | 'gif' | null {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) return 'png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'jpg';
  if (lower.endsWith('.svg')) return 'svg';
  if (lower.endsWith('.webp')) return 'webp';
  if (lower.endsWith('.gif')) return 'gif';
  return null;
}

const IMG_PLACEHOLDER_RE = /\uE000EPUBIMG:(\d+)\uE000/g;

interface ExtractedImg {
  ext: 'png' | 'jpg' | 'svg' | 'webp' | 'gif';
  alt: string | null;
  bytes: Uint8Array;
}

function replaceImagesWithPlaceholders(
  html: string,
  itemDir: string,
  entries: Map<string, Uint8Array>,
): { html: string; found: ExtractedImg[] } {
  const found: ExtractedImg[] = [];
  const replaced = html.replace(/<img\b([^>]*)\/?>/gi, (_, attrs: string) => {
    const src = attrOf(attrs, 'src');
    if (!src) return '';
    const imgPath =
      itemDir === '.'
        ? posix.normalize(decodeURIComponent(src))
        : posix.normalize(posix.join(itemDir, decodeURIComponent(src)));
    const ext = imageExt(imgPath);
    const data = ext ? entries.get(imgPath) : undefined;
    if (!ext || !data) return '';
    const idx = found.length;
    found.push({ ext, alt: attrOf(attrs, 'alt'), bytes: data });
    return `\n\n\uE000EPUBIMG:${idx}\uE000\n\n`;
  });
  return { html: replaced, found };
}

function parseNavToc(navHtml: string, navDir: string): Map<string, string> {
  const titles = new Map<string, string>();
  const tocNav =
    /<nav\b[^>]*epub:type\s*=\s*["'][^"']*toc[^"']*["'][^>]*>([\s\S]*?)<\/nav>/i.exec(
      navHtml,
    )?.[1] ?? navHtml;
  const linkRe = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = linkRe.exec(tocNav))) {
    const href = attrOf(m[1]!, 'href');
    const label = stripTags(m[2]!);
    if (!href || !label) continue;
    const clean = href.split('#')[0] ?? '';
    if (!clean) continue;
    const resolved = posix.normalize(
      posix.join(navDir, decodeURIComponent(clean)),
    );
    if (!titles.has(resolved)) titles.set(resolved, label);
  }
  return titles;
}

function parseNcxToc(ncxXml: string, ncxDir: string): Map<string, string> {
  const titles = new Map<string, string>();
  const pointRe =
    /<navPoint\b[^>]*>[\s\S]*?<text>([\s\S]*?)<\/text>[\s\S]*?<content\b([^>]*)\/?>/gi;
  let m: RegExpExecArray | null;
  while ((m = pointRe.exec(ncxXml))) {
    const label = stripTags(m[1]!);
    const src = attrOf(m[2]!, 'src');
    if (!label || !src) continue;
    const clean = src.split('#')[0] ?? '';
    if (!clean) continue;
    const resolved = posix.normalize(
      posix.join(ncxDir, decodeURIComponent(clean)),
    );
    if (!titles.has(resolved)) titles.set(resolved, label);
  }
  return titles;
}

export async function readEpub(bytes: Uint8Array): Promise<PdfText> {
  const entries = unzipEntries(bytes);
  const decoder = new TextDecoder('utf-8');
  const readText = (path: string): string | null => {
    const data = entries.get(path);
    return data ? decoder.decode(data) : null;
  };

  const containerXml = readText('META-INF/container.xml');
  if (!containerXml) {
    throw new Error('EPUB is missing META-INF/container.xml');
  }
  const rootfileTag = /<rootfile\b[^>]*>/i.exec(containerXml)?.[0];
  const opfPath = rootfileTag ? attrOf(rootfileTag, 'full-path') : null;
  if (!opfPath) throw new Error('EPUB container.xml has no rootfile full-path');

  const opfXml = readText(opfPath);
  if (!opfXml) throw new Error(`EPUB OPF package not found at ${opfPath}`);
  const opfDir = posix.dirname(opfPath);
  const resolveOpf = (href: string): string =>
    opfDir === '.'
      ? posix.normalize(decodeURIComponent(href))
      : posix.normalize(posix.join(opfDir, decodeURIComponent(href)));

  const titleMatch = /<dc:title\b[^>]*>([\s\S]*?)<\/dc:title>/i.exec(opfXml);
  const authorMatch = /<dc:creator\b[^>]*>([\s\S]*?)<\/dc:creator>/i.exec(
    opfXml,
  );
  const title = titleMatch ? stripTags(titleMatch[1]!) || null : null;
  const author = authorMatch ? stripTags(authorMatch[1]!) || null : null;

  const manifest = new Map<
    string,
    { href: string; mediaType: string; properties: string }
  >();
  let navPath: string | null = null;
  let ncxPath: string | null = null;
  const itemRe = /<item\b([^>]*)\/?>/gi;
  let m: RegExpExecArray | null;
  while ((m = itemRe.exec(opfXml))) {
    const attrs = m[1]!;
    const id = attrOf(attrs, 'id');
    const href = attrOf(attrs, 'href');
    const mediaType = attrOf(attrs, 'media-type') ?? '';
    const properties = attrOf(attrs, 'properties') ?? '';
    if (!id || !href) continue;
    const resolved = resolveOpf(href);
    manifest.set(id, { href: resolved, mediaType, properties });
    if (properties.split(/\s+/).includes('nav')) navPath = resolved;
    if (mediaType === 'application/x-dtbncx+xml') ncxPath = resolved;
  }

  let tocTitles = new Map<string, string>();
  if (navPath) {
    const navHtml = readText(navPath);
    if (navHtml) tocTitles = parseNavToc(navHtml, posix.dirname(navPath));
  }
  if (tocTitles.size === 0 && ncxPath) {
    const ncxXml = readText(ncxPath);
    if (ncxXml) tocTitles = parseNcxToc(ncxXml, posix.dirname(ncxPath));
  }

  const spineIds: string[] = [];
  const itemrefRe = /<itemref\b([^>]*)\/?>/gi;
  while ((m = itemrefRe.exec(opfXml))) {
    const idref = attrOf(m[1]!, 'idref');
    if (idref) spineIds.push(idref);
  }

  const pages: string[] = [];
  const outline: OutlineEntry[] = [];
  const images: PdfImage[] = [];

  for (const idref of spineIds) {
    const item = manifest.get(idref);
    if (!item) continue;
    if (navPath && item.href === navPath) continue;
    const html = readText(item.href);
    if (!html) continue;

    const itemDir = posix.dirname(item.href);
    const { html: htmlWithTokens, found: chapterImages } =
      replaceImagesWithPlaceholders(html, itemDir, entries);
    const textWithTokens = xhtmlToText(htmlWithTokens);
    if (!textWithTokens) continue;

    const startPage = pages.length + 1;
    const rawPages = splitIntoPages(textWithTokens);
    const cleanedPages: string[] = [];

    for (let k = 0; k < rawPages.length; k++) {
      const pageNum = startPage + k;
      let pageImgIndex = 1;
      const cleaned = rawPages[k]!.replace(
        IMG_PLACEHOLDER_RE,
        (_, idxStr: string) => {
          const img = chapterImages[Number(idxStr)];
          if (img) {
            images.push({
              page: pageNum,
              index: pageImgIndex++,
              ext: img.ext,
              alt: img.alt || `Page ${pageNum} image`,
              bytes: img.bytes,
            });
          }
          return '';
        },
      )
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      cleanedPages.push(cleaned);
    }

    pages.push(...cleanedPages);

    const chapterTitle =
      tocTitles.get(item.href) ??
      extractHeadingTitle(html) ??
      `Section ${outline.length + 1}`;
    outline.push({
      title: chapterTitle,
      page: startPage,
      part: null,
      isPart: false,
    });
  }

  return {
    title,
    author,
    pages,
    outline,
    ...(images.length ? { images } : {}),
  };
}
