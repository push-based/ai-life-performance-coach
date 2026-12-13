import { posix } from '@ai-coach/util-path';
import {
  DATED_SIGNIFIER,
  noteResolver,
  PACKETS_FOLDER,
  parseTasks,
  planning,
  PRIORITY_SIGNIFIER,
  type Project,
  type VaultNote,
  VaultTree,
  type Workstream,
} from '@ai-coach/vault-domain';
import type { NoteStore } from '../ports/note-store.js';
import { setFrontmatter } from '../shared/frontmatter.js';
import { safeName } from '../shared/names.js';
import { wikilinkTo } from './task-line-editor.js';

export const PACKET_TYPE = 'intermediate-packet';

export type Candidate =
  | { kind: 'note'; path: string; title: string; tasks: number }
  | { kind: 'checklist'; path: string; section: string; items: number }
  | { kind: 'file'; path: string };

export interface HarvestAssetDoc {
  name: string;
  how: string;
}

export interface HarvestTimelineStep {
  when: string;
  what: string;
}

export interface HarvestFilesInput {
  banners?: string[];
  eventPhotos?: string[];
  speakerPhotos?: string[];
  other?: string[];
}

export type HarvestMode = 'create' | 'update';

export interface HarvestTasksInput {
  from?: string[];
  lessons?: string[];
  text?: string;
  remove?: string[];
}

export interface HarvestPostsInput {
  from?: string[];
  text?: string;
  remove?: string[];
}

export interface HarvestPacketInput {
  mode?: HarvestMode;
  name: string;
  description?: string;
  reuseSteps?: string[];
  timeline?: HarvestTimelineStep[];
  assets?: HarvestAssetDoc[];
  tasks?: HarvestTasksInput;
  posts?: HarvestPostsInput;
  files?: HarvestFilesInput;
  removeFiles?: string[];
  removeNotes?: string[];
}

export interface HarvestPlan {
  project: string;
  workstream: string;
  candidates: Candidate[];
  existingPackets: string[];
  packet: {
    name: string;
    folder: string;
    frontNote: string;
    notes: string[];
    files: string[];
  } | null;
  errors: string[];
  warnings: string[];
  collisions: string[];
  writes: Record<string, string>;
  updates: Record<string, string>;
  copies: { from: string; to: string }[];
  deletes: string[];
}

const HEADING = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
const CHECKBOX = /^(\s*[-*+]\s+)\[(.)\]/;
const SPACED_DATE = new RegExp(`\\s*${DATED_SIGNIFIER.source}`, 'gu');
const SPACED_PRIORITY = new RegExp(`\\s*${PRIORITY_SIGNIFIER.source}`, 'gu');
const WIKILINK_OR_EMBED = /(!?)\[\[([^\]|#]+)(#[^\]|]+)?(\|[^\]]+)?\]\]/g;

const TRANSLITERATE: Record<string, string> = {
  ł: 'l',
  Ł: 'l',
  đ: 'd',
  Đ: 'd',
  ø: 'o',
  Ø: 'o',
  ß: 'ss',
};

export function workstreamPrefix(workstream: string): string {
  const withoutDate = workstream.replace(/\s+\d{4}-\d{2}-\d{2}$/, '').trim();
  const base = withoutDate || workstream;
  const ascii = base
    .replace(/[łŁđĐøØß]/g, (c) => TRANSLITERATE[c] ?? c)
    .normalize('NFKD')
    .replace(/[^\p{ASCII}]/gu, '');
  return (
    ascii
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'workstream'
  );
}

export function resetChecklist(text: string): string {
  return text
    .split('\n')
    .map((l) => {
      if (!CHECKBOX.test(l)) return l;
      return l
        .replace(CHECKBOX, '$1[ ]')
        .replace(SPACED_DATE, '')
        .replace(SPACED_PRIORITY, '')
        .replace(/\s+#slipped\/[0-9A-Za-z-]+/g, '')
        .replace(/\s+\^[A-Za-z0-9-]+\s*$/, '')
        .replace(/\s+$/, '');
    })
    .join('\n');
}

function stripLeadingH1(text: string): string {
  return text.replace(/^\s*#\s+[^\n]+(?:\n+|$)/, '').trim();
}

function sections(body: string): { heading: string; text: string }[] {
  const lines = body.split('\n');
  const out: { heading: string; text: string }[] = [];
  lines.forEach((l, i) => {
    const h = l.match(HEADING);
    if (!h) return;
    let end = lines.findIndex(
      (m, j) => j > i && (m.match(HEADING)?.[1].length ?? 7) <= h[1].length,
    );
    if (end < 0) end = lines.length;
    out.push({
      heading: h[2].trim(),
      text: lines
        .slice(i + 1, end)
        .join('\n')
        .trim(),
    });
  });
  return out;
}

function filesIn(tree: VaultTree, folder: string): string[] {
  const out: string[] = [];
  const walk = (rel: string) => {
    for (const e of tree.entries(rel)) {
      if (e.name.startsWith('.')) continue;
      const child = posix.join(rel, e.name);
      if (e.isDirectory()) walk(child);
      else if (!e.name.endsWith('.md')) out.push(child);
    }
  };
  walk(folder);
  return out;
}

function shortestUniquePathLink(
  allNotePaths: string[],
  targetPath: string,
): string {
  const noExt = targetPath.endsWith('.md')
    ? targetPath.slice(0, -3)
    : targetPath;
  const parts = noExt.split('/');
  for (let len = 2; len <= parts.length; len++) {
    const suffix = parts.slice(-len).join('/');
    const suffixMd = `${suffix}.md`.toLowerCase();
    const matches = allNotePaths.filter((p) => {
      const lower = p.toLowerCase();
      return lower === suffixMd || lower.endsWith(`/${suffixMd}`);
    });
    if (matches.length === 1 && matches[0] === targetPath) return suffix;
  }
  return noExt;
}

interface CopiedFile {
  from: string;
  to: string;
  prefixed: string;
  category: 'banners' | 'eventPhotos' | 'speakerPhotos' | 'other';
}

function buildPacketFrontmatter(
  projectName: string,
  wsFrontmatter: string,
  today: string,
): string[] {
  return [
    '---',
    `type: ${PACKET_TYPE}`,
    `project: "[[${projectName}]]"`,
    `workstream: "${wsFrontmatter}"`,
    `harvested: ${today}`,
    '---',
  ];
}

function setFrontmatterKey(
  content: string,
  key: string,
  value: string,
): string {
  const m = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return content;
  const nl = content.includes('\r\n') ? '\r\n' : '\n';
  const lines = m[1].split(/\r?\n/);
  const idx = lines.findIndex((l) => new RegExp(`^${key}\\s*:`).test(l));
  const nextLine = `${key}: ${value}`;
  if (idx >= 0) lines[idx] = nextLine;
  else lines.push(nextLine);
  return `---${nl}${lines.join(nl)}${nl}---${nl}${content.slice(m[0].length)}`;
}

function removeMatchingLines(
  content: string,
  needles: string[],
  noteLabel: string,
  packetName: string,
  errors: string[],
): string {
  if (!needles.length) return content;
  const fmMatch = content.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
  const fm = fmMatch ? fmMatch[0] : '';
  let bodyLines = content.slice(fm.length).split('\n');
  for (const raw of needles) {
    const needle = raw.trim().toLowerCase();
    if (!needle) continue;
    const before = bodyLines.length;
    bodyLines = bodyLines.filter(
      (l) => !l.trim().toLowerCase().includes(needle),
    );
    if (bodyLines.length === before) {
      errors.push(
        `packet "${packetName}": "${raw.trim()}" not found in ${noteLabel}`,
      );
    }
  }
  const collapsed = bodyLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\n+$/, '');
  return `${fm}${collapsed}\n`;
}

function removeFileEmbeds(content: string, filenames: string[]): string {
  if (!filenames.length) return content;
  const targets = new Set(filenames.map((f) => f.toLowerCase()));
  const out: string[] = [];
  for (const line of content.split('\n')) {
    const standalone = line
      .trim()
      .match(/^!\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]$/);
    if (
      standalone &&
      targets.has(posix.basename(standalone[1].trim()).toLowerCase())
    )
      continue;
    const cleaned = line
      .replace(
        /\s*!\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g,
        (m, raw: string) =>
          targets.has(posix.basename(raw.trim()).toLowerCase()) ? '' : m,
      )
      .replace(/ {2,}/g, ' ')
      .replace(/\s+$/, '');
    out.push(cleaned);
  }
  return `${out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\n+$/, '')}\n`;
}

function appendToSection(
  content: string,
  heading: string,
  linesToAdd: string[],
  headerLines: string[] = [],
  blankBetween = false,
): string {
  if (!linesToAdd.length) return content;
  const all = content.replace(/\n+$/, '').split('\n');
  const at = all.findIndex(
    (l) =>
      /^##\s+/.test(l) &&
      l
        .replace(/^##\s+/, '')
        .trim()
        .toLowerCase() === heading.toLowerCase(),
  );
  if (at < 0) {
    const block = [
      `## ${heading}`,
      '',
      ...headerLines,
      ...(blankBetween
        ? linesToAdd.flatMap((x) => [x, '']).slice(0, -1)
        : linesToAdd),
    ];
    return `${all.join('\n')}\n\n${block.join('\n')}\n`;
  }
  let end = all.findIndex((l, i) => i > at && /^#{1,2}\s+/.test(l));
  if (end < 0) end = all.length;
  let last = end - 1;
  while (last > at && all[last].trim() === '') last--;
  const before = all.slice(0, last + 1);
  const after = all.slice(last + 1);
  const insert = blankBetween ? linesToAdd.flatMap((x) => ['', x]) : linesToAdd;
  return `${[...before, ...insert, ...after].join('\n').replace(/\n+$/, '')}\n`;
}

function replaceSection(
  content: string,
  heading: string,
  bodyLines: string[],
): string {
  const all = content.replace(/\n+$/, '').split('\n');
  const at = all.findIndex(
    (l) =>
      /^##\s+/.test(l) &&
      l
        .replace(/^##\s+/, '')
        .trim()
        .toLowerCase() === heading.toLowerCase(),
  );
  if (at < 0) {
    if (!bodyLines.length) return content;
    return `${all.join('\n')}\n\n## ${heading}\n\n${bodyLines.join('\n')}\n`;
  }
  let end = all.findIndex((l, i) => i > at && /^#{1,2}\s+/.test(l));
  if (end < 0) end = all.length;
  const before = all.slice(0, at);
  const after = all.slice(end);
  if (!bodyLines.length) {
    return `${[...before, ...after]
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/\n+$/, '')}\n`;
  }
  const section = [
    `## ${heading}`,
    '',
    ...bodyLines,
    ...(after.length ? [''] : []),
  ];
  return `${[...before, ...section, ...after].join('\n').replace(/\n+$/, '')}\n`;
}

function appendUpdateProvenance(content: string, line: string): string {
  const all = content.replace(/\n+$/, '').split('\n');
  let anchor = -1;
  for (let i = 0; i < all.length; i++) {
    if (/^(From |Updated from )/.test(all[i])) anchor = i;
    else if (/^##\s+/.test(all[i])) break;
  }
  if (anchor < 0) return content;
  if (all.slice(0, anchor + 1).includes(line)) return content;
  all.splice(anchor + 1, 0, line);
  return `${all.join('\n')}\n`;
}

function replaceDescriptionParagraph(
  content: string,
  description: string,
): string {
  const all = content.replace(/\n+$/, '').split('\n');
  let provEnd = -1;
  let firstH2 = all.length;
  for (let i = 0; i < all.length; i++) {
    if (/^(From |Updated from )/.test(all[i])) provEnd = i;
    if (/^##\s+/.test(all[i])) {
      firstH2 = i;
      break;
    }
  }
  if (provEnd < 0) return content;
  const before = all.slice(0, provEnd + 1);
  const after = all.slice(firstH2);
  return `${[...before, '', description.trim(), ...(after.length ? ['', ...after] : [])].join('\n')}\n`;
}

function nextNumberedIndex(content: string, heading: string): number {
  const all = content.split('\n');
  const at = all.findIndex(
    (l) =>
      /^##\s+/.test(l) &&
      l
        .replace(/^##\s+/, '')
        .trim()
        .toLowerCase() === heading.toLowerCase(),
  );
  if (at < 0) return 1;
  let end = all.findIndex((l, i) => i > at && /^#{1,2}\s+/.test(l));
  if (end < 0) end = all.length;
  let max = 0;
  for (let i = at + 1; i < end; i++) {
    const m = all[i].match(/^\s*(\d+)\.\s+/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max + 1;
}

function findCopiedFile(
  rawTarget: string,
  wsPath: string,
  copiedByPath: Map<string, CopiedFile>,
  copiedByBase: Map<string, CopiedFile[]>,
): CopiedFile | undefined {
  const cleaned = rawTarget.trim().replace(/^\/+/, '');
  const exact =
    copiedByPath.get(cleaned) ?? copiedByPath.get(posix.join(wsPath, cleaned));
  if (exact) return exact;
  if (!cleaned.includes('/')) {
    const list = copiedByBase.get(cleaned.toLowerCase()) ?? [];
    if (list.length === 1) return list[0];
  } else {
    const lower = cleaned.toLowerCase();
    const suffixMatches = [...copiedByPath.values()].filter((c) =>
      c.from.toLowerCase().endsWith(`/${lower}`),
    );
    if (suffixMatches.length === 1) return suffixMatches[0];
  }
  return undefined;
}

function rewriteNoteContent(
  text: string,
  srcNotePath: string,
  opts: {
    mode: 'packet' | 'source';
    wsPath: string;
    resolver: ReturnType<typeof noteResolver>;
    allPostPaths: string[];
    postCountByName: Map<string, number>;
    newBasenames: Set<string>;
    sourceToPacketNote: Map<string, string>;
    copiedByPath: Map<string, CopiedFile>;
    copiedByBase: Map<string, CopiedFile[]>;
  },
): string {
  return text.replace(
    WIKILINK_OR_EMBED,
    (
      match,
      bang: string,
      rawTarget: string,
      heading: string | undefined,
      alias: string | undefined,
    ) => {
      const target = rawTarget.trim();
      const headingPart = heading ?? '';
      const aliasPart = alias ?? '';

      if (opts.mode === 'packet') {
        const copied = findCopiedFile(
          target,
          opts.wsPath,
          opts.copiedByPath,
          opts.copiedByBase,
        );
        if (copied)
          return `${bang}[[${copied.prefixed}${headingPart}${aliasPart}]]`;
      }

      if (bang === '!') return match;

      const resolved = opts.resolver.resolve(srcNotePath, {
        kind: 'wikilink',
        target,
      });
      if (!resolved) return match;

      const desired =
        opts.mode === 'packet'
          ? (opts.sourceToPacketNote.get(resolved) ?? resolved)
          : resolved;
      const baseKey = posix.basename(desired, '.md').toLowerCase();
      const ambiguous = (opts.postCountByName.get(baseKey) ?? 0) > 1;
      const redirected =
        opts.mode === 'packet' && opts.sourceToPacketNote.has(resolved);

      if (opts.mode === 'source' && !opts.newBasenames.has(baseKey))
        return match;
      if (!redirected && (target.includes('/') || !ambiguous)) return match;

      const linkPath = ambiguous
        ? shortestUniquePathLink(opts.allPostPaths, desired)
        : posix.basename(desired, '.md');
      const displayAlias = aliasPart || `|${target}`;
      return `[[${linkPath}${headingPart}${displayAlias}]]`;
    },
  );
}

export function harvestWorkstream(
  tree: VaultTree,
  notes: VaultNote[],
  project: string,
  workstream: string,
  packet: HarvestPacketInput | undefined,
  today: string,
): HarvestPlan {
  const out: HarvestPlan = {
    project,
    workstream,
    candidates: [],
    existingPackets: [],
    packet: null,
    errors: [],
    warnings: [],
    collisions: [],
    writes: {},
    updates: {},
    copies: [],
    deletes: [],
  };
  const p = planning(tree, notes);
  const pr: Project | undefined = p.projects.find(
    (x) => x.name === project && !x.archived,
  );
  if (!pr) {
    out.errors.push(`no project ${project} in 1.Projects`);
    return out;
  }
  const packetsRoot = posix.join(pr.folder, PACKETS_FOLDER);
  if (tree.isDir(packetsRoot)) {
    out.existingPackets = tree
      .entries(packetsRoot)
      .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  }
  const ws: Workstream | undefined = pr.workstreams.find(
    (w) => w.name === workstream,
  );
  if (!ws) {
    out.errors.push(
      `no workstream ${workstream} in ${pr.folder}; it has ${pr.workstreams.map((w) => w.name).join(', ') || 'none'}`,
    );
    return out;
  }
  if (ws.status !== 'finished')
    out.errors.push(
      `${workstream} is ${ws.status ?? 'without a status'}: set its status to finished first, then harvest it`,
    );

  const byPath = new Map(notes.map((n) => [n.path, n]));
  const isFolder = !ws.path.endsWith('.md');
  for (const path of ws.notes) {
    const n = byPath.get(path)!;
    out.candidates.push({
      kind: 'note',
      path,
      title: n.title,
      tasks: parseTasks(path, n.body).length,
    });
    for (const s of sections(n.body)) {
      const items = parseTasks(path, s.text).length;
      if (items >= 3)
        out.candidates.push({
          kind: 'checklist',
          path,
          section: s.heading,
          items,
        });
    }
  }
  if (isFolder)
    for (const f of filesIn(tree, ws.path))
      out.candidates.push({ kind: 'file', path: f });
  if (!packet) return out;

  const mode: HarvestMode = packet.mode ?? 'create';
  const isUpdate = mode === 'update';
  const safePacketName = safeName(packet.name);
  if (!safePacketName) {
    out.errors.push(
      `packet "${packet.name}": the name is empty once characters Obsidian forbids are removed`,
    );
    return out;
  }
  if (!isUpdate && !packet.description?.trim()) {
    out.errors.push(
      `packet "${packet.name}": provide a description of what it is for and when to reuse it`,
    );
    return out;
  }

  const packetFolder = posix.join(pr.folder, PACKETS_FOLDER, safePacketName);
  const frontNotePath = posix.join(packetFolder, `${safePacketName}.md`);
  const tasksPath = posix.join(packetFolder, 'tasks.md');
  const postsPath = posix.join(packetFolder, 'posts.md');

  if (isUpdate) {
    if (!tree.isDir(packetFolder) || !tree.exists(frontNotePath)) {
      out.errors.push(
        `packet "${packet.name}": no existing Intermediate Packet folder at ${packetFolder} to update`,
      );
      return out;
    }
  }

  const targets = new Set<string>();
  const claim = (to: string) => {
    if (tree.exists(to) || targets.has(to)) {
      out.collisions.push(to);
      return false;
    }
    targets.add(to);
    return true;
  };

  if (!isUpdate && tree.exists(packetFolder)) out.collisions.push(packetFolder);

  const deleteSet = new Set<string>();
  const deletedFilenames: string[] = [];
  if (isUpdate) {
    const resolvePacketPath = (raw: string): string | null => {
      const cleaned = raw.trim().replace(/\\/g, '/').replace(/^\/+/, '');
      const full = cleaned.startsWith(`${packetFolder}/`)
        ? posix.normalize(cleaned)
        : posix.normalize(posix.join(packetFolder, cleaned));
      if (!full.startsWith(`${packetFolder}/`)) return null;
      return full;
    };
    for (const raw of packet.removeFiles ?? []) {
      const full = resolvePacketPath(raw);
      if (!full) {
        out.errors.push(
          `packet "${packet.name}": ${raw} is not inside ${packetFolder}`,
        );
        continue;
      }
      if (full.endsWith('.md')) {
        out.errors.push(
          `packet "${packet.name}": ${raw} is a note; use removeNotes to remove notes`,
        );
        continue;
      }
      if (!tree.exists(full) || !tree.isFile(full)) {
        out.errors.push(`packet "${packet.name}": no file ${full} to remove`);
        continue;
      }
      if (!deleteSet.has(full)) {
        deleteSet.add(full);
        out.deletes.push(full);
        deletedFilenames.push(posix.basename(full));
      }
    }
    for (const raw of packet.removeNotes ?? []) {
      const full = resolvePacketPath(raw);
      if (!full) {
        out.errors.push(
          `packet "${packet.name}": ${raw} is not inside ${packetFolder}`,
        );
        continue;
      }
      if (full === frontNotePath) {
        out.errors.push(
          `packet "${packet.name}": cannot remove the front note ${frontNotePath}`,
        );
        continue;
      }
      if (!full.endsWith('.md')) {
        out.errors.push(
          `packet "${packet.name}": ${raw} is not a markdown note; use removeFiles`,
        );
        continue;
      }
      if (!tree.exists(full) || !tree.isFile(full)) {
        out.errors.push(`packet "${packet.name}": no note ${full} to remove`);
        continue;
      }
      if (!deleteSet.has(full)) {
        deleteSet.add(full);
        out.deletes.push(full);
      }
    }
  }

  const inWorkstream = (path: string) =>
    isFolder ? path.startsWith(`${ws.path}/`) : path === ws.path;

  const prefix = workstreamPrefix(ws.name);
  const copiedFiles: CopiedFile[] = [];
  const copiedByPath = new Map<string, CopiedFile>();
  const copiedByBase = new Map<string, CopiedFile[]>();

  const fileGroups: {
    category: CopiedFile['category'];
    subfolder: string;
    sources: string[];
  }[] = [
    {
      category: 'banners',
      subfolder: 'banners',
      sources: packet.files?.banners ?? [],
    },
    {
      category: 'eventPhotos',
      subfolder: 'photos/event',
      sources: packet.files?.eventPhotos ?? [],
    },
    {
      category: 'speakerPhotos',
      subfolder: 'photos/speakers',
      sources: packet.files?.speakerPhotos ?? [],
    },
    {
      category: 'other',
      subfolder: 'assets',
      sources: packet.files?.other ?? [],
    },
  ];

  for (const group of fileGroups) {
    for (const src of group.sources) {
      if (!inWorkstream(src)) {
        out.errors.push(
          `packet "${packet.name}": ${src} is not in the workstream ${workstream}`,
        );
        continue;
      }
      if (!tree.exists(src) || !tree.isFile(src)) {
        out.errors.push(`packet "${packet.name}": no file ${src}`);
        continue;
      }
      const base = posix.basename(src);
      const prefixed = base.toLowerCase().startsWith(`${prefix}-`)
        ? base
        : `${prefix}-${base}`;
      const to = posix.join(packetFolder, group.subfolder, prefixed);
      const existing = out.copies.find((c) => c.to === to);
      if (!existing) {
        if (claim(to)) out.copies.push({ from: src, to });
      } else if (existing.from !== src) {
        out.collisions.push(to);
        continue;
      }
      const entry: CopiedFile = {
        from: src,
        to,
        prefixed,
        category: group.category,
      };
      copiedFiles.push(entry);
      copiedByPath.set(src, entry);
      const baseKey = base.toLowerCase();
      copiedByBase.set(baseKey, [...(copiedByBase.get(baseKey) ?? []), entry]);
    }
  }

  interface ExtractedPart {
    srcPath: string;
    heading: string | null;
    text: string;
  }

  const extractParts = (refs: string[], reset: boolean): ExtractedPart[] => {
    const parts: ExtractedPart[] = [];
    for (const ref of refs) {
      const [src, section] = ref.split('#');
      if (!inWorkstream(src)) {
        out.errors.push(
          `packet "${packet.name}": ${src} is not in the workstream ${workstream}`,
        );
        continue;
      }
      const n = byPath.get(src);
      if (!n) {
        out.errors.push(`packet "${packet.name}": no note ${src}`);
        continue;
      }
      if (section) {
        const part = sections(n.body).find(
          (s) => s.heading.toLowerCase() === section.trim().toLowerCase(),
        );
        if (!part) {
          out.errors.push(
            `packet "${packet.name}": no section "${section}" in ${src}`,
          );
          continue;
        }
        parts.push({
          srcPath: src,
          heading: part.heading,
          text: reset ? resetChecklist(part.text) : part.text,
        });
      } else {
        const body = stripLeadingH1(n.body);
        parts.push({
          srcPath: src,
          heading: refs.length > 1 ? n.title : null,
          text: reset ? resetChecklist(body) : body,
        });
      }
    }
    return parts;
  };

  const existingTasks =
    isUpdate && tree.exists(tasksPath) && !deleteSet.has(tasksPath);
  const existingPosts =
    isUpdate && tree.exists(postsPath) && !deleteSet.has(postsPath);
  const wantsTasks = Boolean(
    packet.tasks?.from?.length ||
    packet.tasks?.lessons?.length ||
    packet.tasks?.text?.trim() ||
    packet.tasks?.remove?.length,
  );
  const wantsPosts = Boolean(
    packet.posts?.from?.length ||
    packet.posts?.text?.trim() ||
    packet.posts?.remove?.length,
  );
  const hasTasks = !deleteSet.has(tasksPath) && (existingTasks || wantsTasks);
  const hasPosts = !deleteSet.has(postsPath) && (existingPosts || wantsPosts);

  const taskParts = extractParts(packet.tasks?.from ?? [], true);
  const postParts = extractParts(packet.posts?.from ?? [], false);

  const sourceToPacketNote = new Map<string, string>();
  for (const ref of packet.tasks?.from ?? []) {
    const [src] = ref.split('#');
    if (byPath.has(src)) sourceToPacketNote.set(src, tasksPath);
  }
  for (const ref of packet.posts?.from ?? []) {
    const [src] = ref.split('#');
    if (byPath.has(src)) sourceToPacketNote.set(src, postsPath);
  }

  const newNotePaths = [
    ...(isUpdate ? [] : [frontNotePath]),
    ...(hasTasks && !existingTasks ? [tasksPath] : []),
    ...(hasPosts && !existingPosts ? [postsPath] : []),
  ];
  const newBasenames = new Set(
    newNotePaths.map((pth) => posix.basename(pth, '.md').toLowerCase()),
  );
  const allPostPaths = [
    ...notes.map((n) => n.path).filter((pth) => !deleteSet.has(pth)),
    ...newNotePaths,
  ];
  const postCountByName = new Map<string, number>();
  for (const pth of allPostPaths) {
    const k = posix.basename(pth, '.md').toLowerCase();
    postCountByName.set(k, (postCountByName.get(k) ?? 0) + 1);
  }

  const resolver = noteResolver(notes);
  const linkTo = (note: string | null, name: string) => {
    if (!note) return name;
    const link = wikilinkTo(resolver, note, note);
    if (link === `[[${note.slice(0, -3)}|${name}]]`)
      out.warnings.push(
        `${name} names more than one note, so the packet links ${note} by path; that link breaks when the project is archived`,
      );
    return link;
  };
  const projectLink = linkTo(pr.note, pr.name);
  const wsLink = linkTo(ws.note, ws.name);
  const wsFrontmatter = ws.note ? wsLink : `[[${ws.name}]]`;
  const frontmatter = buildPacketFrontmatter(pr.name, wsFrontmatter, today);

  const linkToPacketNote = (notePath: string, label: string) => {
    const baseKey = posix.basename(notePath, '.md').toLowerCase();
    const target =
      (postCountByName.get(baseKey) ?? 0) > 1
        ? shortestUniquePathLink(allPostPaths, notePath)
        : posix.basename(notePath, '.md');
    return `[[${target}|${label}]]`;
  };

  const writtenNotes: string[] = [];

  if (existingTasks && (wantsTasks || deletedFilenames.length)) {
    let next = tree.text(tasksPath);
    next = removeMatchingLines(
      next,
      packet.tasks?.remove ?? [],
      'tasks.md',
      packet.name,
      out.errors,
    );
    next = removeFileEmbeds(next, deletedFilenames);
    if (packet.tasks?.text?.trim()) {
      next = `${next.replace(/\n+$/, '')}\n\n${packet.tasks.text.trim()}\n`;
    }
    for (const part of taskParts) {
      const rewritten = rewriteNoteContent(part.text, part.srcPath, {
        mode: 'packet',
        wsPath: ws.path,
        resolver,
        allPostPaths,
        postCountByName,
        newBasenames,
        sourceToPacketNote,
        copiedByPath,
        copiedByBase,
      });
      const block = [
        ...(part.heading ? [`## ${part.heading}`, ''] : []),
        ...(rewritten ? [rewritten] : []),
      ].join('\n');
      if (block) next = `${next.replace(/\n+$/, '')}\n\n${block}\n`;
    }
    if (packet.tasks?.lessons?.length) {
      const lessonLines = packet.tasks.lessons
        .map((l) => l.trim().replace(/^-\s*\[.\]\s*/, ''))
        .filter(Boolean)
        .map((l) => `- [ ] ${l}`);
      next = appendToSection(next, 'Lessons for next time', lessonLines);
    }
    if (next !== tree.text(tasksPath)) {
      next = setFrontmatterKey(next, 'updated', today);
      out.updates[tasksPath] = next;
      writtenNotes.push(tasksPath);
    }
  } else if (hasTasks && !existingTasks && claim(tasksPath)) {
    const lines: string[] = [...frontmatter, `# ${packet.name} — Tasks`, ''];
    if (packet.tasks?.text?.trim()) lines.push(packet.tasks.text.trim(), '');
    for (const part of taskParts) {
      const rewritten = rewriteNoteContent(part.text, part.srcPath, {
        mode: 'packet',
        wsPath: ws.path,
        resolver,
        allPostPaths,
        postCountByName,
        newBasenames,
        sourceToPacketNote,
        copiedByPath,
        copiedByBase,
      });
      if (part.heading) lines.push(`## ${part.heading}`, '');
      if (rewritten) lines.push(rewritten, '');
    }
    if (packet.tasks?.lessons?.length) {
      lines.push('## Lessons for next time', '');
      for (const lesson of packet.tasks.lessons) {
        const cleaned = lesson.trim().replace(/^-\s*\[.\]\s*/, '');
        if (cleaned) lines.push(`- [ ] ${cleaned}`);
      }
      lines.push('');
    }
    out.writes[tasksPath] = `${lines.join('\n').replace(/\n+$/, '')}\n`;
    writtenNotes.push(tasksPath);
  }

  if (existingPosts && (wantsPosts || deletedFilenames.length)) {
    let next = tree.text(postsPath);
    next = removeMatchingLines(
      next,
      packet.posts?.remove ?? [],
      'posts.md',
      packet.name,
      out.errors,
    );
    next = removeFileEmbeds(next, deletedFilenames);
    if (packet.posts?.text?.trim()) {
      next = `${next.replace(/\n+$/, '')}\n\n${packet.posts.text.trim()}\n`;
    }
    for (const part of postParts) {
      const rewritten = rewriteNoteContent(part.text, part.srcPath, {
        mode: 'packet',
        wsPath: ws.path,
        resolver,
        allPostPaths,
        postCountByName,
        newBasenames,
        sourceToPacketNote,
        copiedByPath,
        copiedByBase,
      });
      const block = [
        ...(part.heading ? [`## ${part.heading}`, ''] : []),
        ...(rewritten ? [rewritten] : []),
      ].join('\n');
      if (block) next = `${next.replace(/\n+$/, '')}\n\n${block}\n`;
    }
    if (next !== tree.text(postsPath)) {
      next = setFrontmatterKey(next, 'updated', today);
      out.updates[postsPath] = next;
      writtenNotes.push(postsPath);
    }
  } else if (hasPosts && !existingPosts && claim(postsPath)) {
    const lines: string[] = [...frontmatter, `# ${packet.name} — Posts`, ''];
    if (packet.posts?.text?.trim()) lines.push(packet.posts.text.trim(), '');
    for (const part of postParts) {
      const rewritten = rewriteNoteContent(part.text, part.srcPath, {
        mode: 'packet',
        wsPath: ws.path,
        resolver,
        allPostPaths,
        postCountByName,
        newBasenames,
        sourceToPacketNote,
        copiedByPath,
        copiedByBase,
      });
      if (part.heading) lines.push(`## ${part.heading}`, '');
      if (rewritten) lines.push(rewritten, '');
    }
    out.writes[postsPath] = `${lines.join('\n').replace(/\n+$/, '')}\n`;
    writtenNotes.push(postsPath);
  }

  const existingFilesIn = (sub: string) => {
    const dir = posix.join(packetFolder, sub);
    if (!isUpdate || !tree.isDir(dir)) return [];
    return filesIn(tree, dir).filter((f) => !deleteSet.has(f));
  };
  const banners = copiedFiles.filter((f) => f.category === 'banners');
  const eventPhotos = copiedFiles.filter((f) => f.category === 'eventPhotos');
  const speakerPhotos = copiedFiles.filter(
    (f) => f.category === 'speakerPhotos',
  );
  const otherFiles = copiedFiles.filter((f) => f.category === 'other');

  const bannerCount = existingFilesIn('banners').length + banners.length;
  const eventPhotoCount =
    existingFilesIn('photos/event').length + eventPhotos.length;
  const speakerPhotoCount =
    existingFilesIn('photos/speakers').length + speakerPhotos.length;
  const otherFileCount = existingFilesIn('assets').length + otherFiles.length;

  const tocRows: [string, string][] = [];
  if (hasTasks)
    tocRows.push([
      linkToPacketNote(tasksPath, 'tasks.md'),
      'Reset checklist and lessons for next time',
    ]);
  if (hasPosts)
    tocRows.push([
      linkToPacketNote(postsPath, 'posts.md'),
      'Reusable post and announcement texts',
    ]);
  if (bannerCount)
    tocRows.push([
      '`banners/`',
      `${bannerCount} banner example${bannerCount === 1 ? '' : 's'}`,
    ]);
  if (eventPhotoCount)
    tocRows.push([
      '`photos/event/`',
      `${eventPhotoCount} event photo example${eventPhotoCount === 1 ? '' : 's'}`,
    ]);
  if (speakerPhotoCount)
    tocRows.push([
      '`photos/speakers/`',
      `${speakerPhotoCount} speaker photo example${speakerPhotoCount === 1 ? '' : 's'}`,
    ]);
  if (otherFileCount)
    tocRows.push([
      '`assets/`',
      `${otherFileCount} supporting file${otherFileCount === 1 ? '' : 's'}`,
    ]);

  if (isUpdate) {
    let front = tree.text(frontNotePath);
    front = setFrontmatterKey(front, 'updated', today);
    front = appendUpdateProvenance(front, `Updated from ${wsLink} (${today}).`);
    if (packet.description?.trim()) {
      front = replaceDescriptionParagraph(front, packet.description);
    }
    if (packet.reuseSteps?.length) {
      let idx = nextNumberedIndex(front, 'How to reuse');
      const stepLines = packet.reuseSteps
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => `${idx++}. ${s}`);
      front = appendToSection(front, 'How to reuse', stepLines);
    }
    if (packet.timeline?.length) {
      const rows = packet.timeline.map(
        (step) => `| ${step.when.trim()} | ${step.what.trim()} |`,
      );
      front = appendToSection(front, 'Timeline', rows, [
        '| When | What |',
        '| --- | --- |',
      ]);
    }
    if (packet.assets?.length) {
      const assetLines = packet.assets.map(
        (asset) => `- **${asset.name.trim()}**: ${asset.how.trim()}`,
      );
      front = appendToSection(front, 'How assets were made', assetLines);
    }
    front = replaceSection(
      front,
      'Contents',
      tocRows.length
        ? [
            '| Item | Holds |',
            '| --- | --- |',
            ...tocRows.map(([item, holds]) => `| ${item} | ${holds} |`),
          ]
        : [],
    );
    front = removeFileEmbeds(front, deletedFilenames);
    if (banners.length) {
      front = appendToSection(
        front,
        'Banners',
        banners.map((b) => `![[${b.prefixed}]]`),
        [],
        true,
      );
    }
    out.updates[frontNotePath] = front;
    writtenNotes.unshift(frontNotePath);
  } else if (claim(frontNotePath)) {
    const lines: string[] = [
      ...frontmatter,
      `# ${packet.name}`,
      '',
      `From ${projectLink} → ${wsLink}.`,
      '',
      packet.description!.trim(),
      '',
    ];

    if (packet.reuseSteps?.length) {
      lines.push('## How to reuse', '');
      packet.reuseSteps.forEach((step, idx) => {
        if (step.trim()) lines.push(`${idx + 1}. ${step.trim()}`);
      });
      lines.push('');
    }

    if (packet.timeline?.length) {
      lines.push('## Timeline', '', '| When | What |', '| --- | --- |');
      for (const step of packet.timeline) {
        lines.push(`| ${step.when.trim()} | ${step.what.trim()} |`);
      }
      lines.push('');
    }

    if (packet.assets?.length) {
      lines.push('## How assets were made', '');
      for (const asset of packet.assets) {
        lines.push(`- **${asset.name.trim()}**: ${asset.how.trim()}`);
      }
      lines.push('');
    }

    if (tocRows.length) {
      lines.push('## Contents', '', '| Item | Holds |', '| --- | --- |');
      for (const [item, holds] of tocRows) {
        lines.push(`| ${item} | ${holds} |`);
      }
      lines.push('');
    }

    if (banners.length) {
      lines.push('## Banners', '');
      for (const b of banners) {
        lines.push(`![[${b.prefixed}]]`, '');
      }
    }

    out.writes[frontNotePath] = `${lines.join('\n').replace(/\n+$/, '')}\n`;
    writtenNotes.unshift(frontNotePath);
  }

  if (!out.errors.length && !out.collisions.length) {
    out.packet = {
      name: packet.name,
      folder: packetFolder,
      frontNote: frontNotePath,
      notes: writtenNotes,
      files: out.copies.map((c) => c.to),
    };

    for (const srcPath of ws.notes) {
      const original = tree.text(srcPath);
      const rewritten = rewriteNoteContent(original, srcPath, {
        mode: 'source',
        wsPath: ws.path,
        resolver,
        allPostPaths,
        postCountByName,
        newBasenames,
        sourceToPacketNote,
        copiedByPath,
        copiedByBase,
      });
      if (rewritten !== original) out.updates[srcPath] = rewritten;
    }

    if (ws.note) {
      const baseText = out.updates[ws.note] ?? tree.text(ws.note);
      const statusEdit = setFrontmatter(tree, notes, ws.note, {
        status: 'migrated',
      });
      if (statusEdit.writes[ws.note]) {
        if (out.updates[ws.note]) {
          const fmMatch = statusEdit.writes[ws.note].match(
            /^---\r?\n[\s\S]*?\r?\n---\r?\n?/,
          );
          const bodyMatch = baseText.replace(
            /^---\r?\n[\s\S]*?\r?\n---\r?\n?/,
            '',
          );
          out.updates[ws.note] = fmMatch
            ? `${fmMatch[0]}${bodyMatch}`
            : statusEdit.writes[ws.note];
        } else {
          out.updates[ws.note] = statusEdit.writes[ws.note];
        }
      }
    }
  }

  return out;
}

export async function executeHarvest(
  store: NoteStore,
  plan: HarvestPlan,
): Promise<void> {
  if (plan.errors.length || plan.collisions.length)
    throw new Error('refusing to apply a plan with errors or collisions');
  for (const c of plan.copies) await store.copyFile(c.from, c.to);
  for (const [path, text] of Object.entries(plan.writes))
    await store.writeText(path, text, { create: true });
  for (const [path, text] of Object.entries(plan.updates))
    await store.replaceText(path, text);
  const dirsToPrune = new Set<string>();
  for (const path of plan.deletes) {
    await store.deleteFile(path);
    const parent = posix.dirname(path);
    if (plan.packet && parent.startsWith(`${plan.packet.folder}/`))
      dirsToPrune.add(parent);
  }
  for (const dir of dirsToPrune) await store.removeEmptyDirs(dir);
}

export const isPacket = (n: VaultNote) => n.frontmatter.type === PACKET_TYPE;
