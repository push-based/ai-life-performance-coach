export interface Section {
  text: string;
  start: number;
  end: number;
}

export function callout(text: string): string {
  return [
    '> [!summary]',
    ...text
      .trim()
      .split(/\r?\n/)
      .map((l) => (l.trim() ? `> ${l}` : '>')),
  ].join('\n');
}

const FOOTNOTE_DEF = /^\[\^([A-Za-z0-9_-]+)\]:[ \t]*(.*)$/;

export function chapterFootnotesOf(content: string): Record<string, string> {
  const out: Record<string, string> = {};
  const lines = content.replace(/\r\n?/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = FOOTNOTE_DEF.exec(lines[i]);
    if (!m) continue;
    const id = m[1];
    const parts = [m[2].trim()];
    while (i + 1 < lines.length && /^(?: {2,}|\t)\S/.test(lines[i + 1])) {
      i++;
      parts.push(lines[i].trim());
    }
    const text = parts.filter(Boolean).join(' ').trim();
    if (text) out[id] = text;
  }
  return out;
}

export function pageSection(content: string, page: number): Section | null {
  const heading = new RegExp(`^## Page ${page}[ \\t]*\\r?$`, 'm').exec(content);
  if (!heading) return null;
  const from = heading.index + heading[0].length;
  const rest = content.slice(from);
  const next = rest.search(/^## Page \d+[ \t]*\r?$/m);
  const regionEnd = next < 0 ? rest.length : next;
  const fnBlock = rest
    .slice(0, regionEnd)
    .search(/\r?\n\r?\n\[\^[A-Za-z0-9_-]+\]:/);
  const stop = from + (fnBlock >= 0 ? fnBlock : regionEnd);
  const raw = content.slice(from, stop);
  const lead = (raw.match(/^(?:\r?\n)*/) as RegExpMatchArray)[0].length;
  const text = raw.slice(lead).replace(/\s+$/, '');
  return { text, start: from + lead, end: from + lead + text.length };
}

export type MarkOp = 'bold' | 'highlight' | 'clear';

export interface MarkChar {
  ch: string;
  src: number;
  b: boolean;
  h: boolean;
}

export type MarkLine =
  { verbatim: string } | { prefix: string; chars: MarkChar[] };

const MARKER = /^(\*\*|__|==)/;

export function parseMarks(text: string): MarkLine[] {
  const out: MarkLine[] = [];
  let b = false,
    h = false,
    at = 0;
  for (const line of text.split('\n')) {
    const start = at;
    at += line.length + 1;
    if (/^>/.test(line) || FOOTNOTE_DEF.test(line) || !line.trim()) {
      out.push({ verbatim: line });
      b = h = false;
      continue;
    }
    const prefix = line.startsWith('\\') ? '\\' : '';
    const chars: MarkChar[] = [];
    for (let i = prefix.length; i < line.length;) {
      const m = MARKER.exec(line.slice(i));
      if (m) {
        if (m[1] === '==') h = !h;
        else b = !b;
        i += 2;
        continue;
      }
      chars.push({ ch: line[i], src: start + i, b, h });
      i++;
    }
    out.push({ prefix, chars });
  }
  return out;
}

function runs(
  chars: MarkChar[],
  on: (c: MarkChar) => boolean,
  cut: (i: number) => boolean = () => false,
): [number, number][] {
  const out: [number, number][] = [];
  let i = 0;
  while (i < chars.length) {
    if (!on(chars[i])) {
      i++;
      continue;
    }
    let j = i + 1;
    while (j < chars.length && on(chars[j]) && !cut(j)) j++;
    let a = i,
      z = j;
    while (a < z && /\s/.test(chars[a].ch)) a++;
    while (z > a && /\s/.test(chars[z - 1].ch)) z--;
    if (z > a) out.push([a, z]);
    i = j;
  }
  return out;
}

function emitParagraph(lines: { prefix: string; chars: MarkChar[] }[]): string {
  const chars: (MarkChar & { prefix?: string })[] = [];
  lines.forEach((l, k) => {
    if (k > 0)
      chars.push({ ch: '\n', src: -1, b: false, h: false, prefix: l.prefix });
    chars.push(...l.chars);
  });
  for (let i = 0; i < chars.length; i++) {
    if (chars[i].prefix === undefined) continue;
    const prev = chars[i - 1],
      next = chars[i + 1];
    chars[i].b = !!prev?.b && !!next?.b;
    chars[i].h = !!prev?.h && !!next?.h;
  }
  const bold = runs(chars, (c) => c.b);
  const boldStart = new Set(bold.map((r) => r[0])),
    boldEnd = new Set(bold.map((r) => r[1]));
  const high = runs(
    chars,
    (c) => c.h,
    (i) => boldStart.has(i) || boldEnd.has(i),
  );
  const open = new Map<number, string>(),
    close = new Map<number, string>();
  for (const [a, z] of bold) {
    open.set(a, '**');
    close.set(z, '**');
  }
  for (const [a, z] of high) {
    open.set(a, (open.get(a) ?? '') + '==');
    close.set(z, '==' + (close.get(z) ?? ''));
  }
  let s = lines[0]?.prefix ?? '';
  for (let i = 0; i <= chars.length; i++) {
    s += close.get(i) ?? '';
    if (i === chars.length) break;
    const c = chars[i];
    s += c.prefix !== undefined ? `\n${c.prefix}` : (open.get(i) ?? '') + c.ch;
  }
  return s;
}

export function applyMark(
  text: string,
  start: number,
  end: number,
  op: MarkOp,
): string {
  const lines = parseMarks(text);
  for (const l of lines) {
    if ('verbatim' in l) continue;
    for (const c of l.chars) {
      if (c.src < start || c.src >= end) continue;
      if (op === 'bold') c.b = true;
      else if (op === 'highlight') c.h = true;
      else c.b = c.h = false;
    }
  }
  const out: string[] = [];
  let para: { prefix: string; chars: MarkChar[] }[] = [];
  const flush = () => {
    if (para.length) out.push(emitParagraph(para));
    para = [];
  };
  for (const l of lines) {
    if ('verbatim' in l) {
      flush();
      out.push(l.verbatim);
    } else para.push(l);
  }
  flush();
  return out.join('\n');
}

const SUMMARY_ONE = /^>[ \t]*\[!summary\][^\n]*(?:\n>[^\n]*)*/im;

function withSummary(region: string, summary: string): string {
  const text = summary.trim();
  const m = SUMMARY_ONE.exec(region);
  if (m) {
    if (!text)
      return (
        region.slice(0, m.index) +
        region.slice(m.index + m[0].length).replace(/^\n+/, '')
      ).replace(/\n{3,}/g, '\n\n');
    return (
      region.slice(0, m.index) +
      callout(text) +
      region.slice(m.index + m[0].length)
    );
  }
  return text ? `${callout(text)}\n\n${region}` : region;
}

export type EditResult =
  | { ok: true; text: string; content: string }
  | { ok: false; status: 400 | 404 | 409; error: string; text?: string };

export function editPageContent(
  content: string,
  page: number,
  base: string | undefined,
  edit: (text: string) => string,
): EditResult {
  const section = pageSection(content, page);
  if (!section) return { ok: false, status: 404, error: `no page ${page}` };
  if (base !== undefined && base !== section.text)
    return {
      ok: false,
      status: 409,
      error: 'the page changed since it was shown; showing it again',
      text: section.text,
    };
  const text = edit(section.text);
  return {
    ok: true,
    text,
    content:
      content.slice(0, section.start) + text + content.slice(section.end),
  };
}

export function setChapterSummary(
  content: string,
  summary: string,
): EditResult {
  const first = content.search(/^## Page \d+[ \t]*\r?$/m);
  if (first < 0)
    return { ok: false, status: 404, error: 'the note has no page headings' };
  const fm = /^---\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n/.exec(content);
  const bodyStart = fm ? fm[0].length : 0;
  const head = content.slice(bodyStart, first);
  const m = SUMMARY_ONE.exec(head);
  const text = summary.trim();
  let next: string;
  if (m) next = withSummary(head, text);
  else if (text) next = `${head.replace(/\n*$/, '\n\n')}${callout(text)}\n\n`;
  else
    return {
      ok: false,
      status: 400,
      error: 'there is no chapter summary to remove',
    };
  return {
    ok: true,
    text: text,
    content: content.slice(0, bodyStart) + next + content.slice(first),
  };
}

export function setPageSummary(
  content: string,
  page: number,
  summary: string,
  base?: string,
): EditResult {
  return editPageContent(content, page, base, (text) =>
    withSummary(text, summary),
  );
}
