import { posix } from '@ai-coach/util-path';
import {
  isRecurrence,
  noteResolver,
  OPEN_CHECKBOX,
  TaskLine,
  type Planning,
  type Priority,
  type VaultNote,
  type VaultTree,
} from '@ai-coach/vault-domain';

export interface TaskFields {
  priority?: Priority;
  recurrence?: string;
  id?: string;
  blockedBy?: string[];
}

export interface NoteEdit {
  note: string;
  line?: number;
  fileLine: number;
  before: string;
  after: string;
  under?: string;
  above?: string;
}

export const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{ASCII}]/gu, '')
    .replace(/\[\[[^\]]*\|([^\]]*)\]\]|\[\[([^\]]*)\]\]/g, '$1$2')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
    .replace(/-+$/, '') || 'goal';

export function addToSection(
  content: string,
  heading: string,
  lines: string[],
): string {
  if (!lines.length) return content;
  const all = content.split('\n');
  const at = all.findIndex(
    (l) =>
      /^#{1,6}\s/.test(l) &&
      l
        .replace(/^#+\s*/, '')
        .trim()
        .toLowerCase() === heading.toLowerCase(),
  );
  if (at < 0)
    return `${content.replace(/\n*$/, '\n')}\n## ${heading}\n\n${lines.join('\n')}\n`;
  let end = all.findIndex((l, i) => i > at && /^#{1,6}\s/.test(l));
  if (end < 0) end = all.length;

  let last = end - 1;
  while (last > at && all[last].trim() === '') last--;
  const before = all.slice(0, last + 1);
  const body = last === at ? ['', ...lines] : lines;
  const after = all.slice(last + 1);
  return [
    ...before,
    ...body,
    ...(after.length && after[0].trim() !== ''
      ? ['']
      : after.length
        ? []
        : ['']),
    ...after,
  ].join('\n');
}

export interface ChildBulletChange {
  pattern: RegExp;
  line: string | null;
}

const indentWidth = (ws: string) => ws.replace(/\t/g, '  ').length;

export class TaskLineEditor {
  private readonly files = new Map<string, string[]>();
  private readonly baseLengths = new Map<string, number>();
  private readonly shifts = new Map<string, { at: number; delta: number }[]>();
  readonly edits: NoteEdit[] = [];

  constructor(
    private readonly tree: VaultTree,
    private readonly originals: Record<string, string>,
    private readonly overlay: Record<string, string> = {},
  ) {}

  private shiftBefore(path: string, baseIndex: number): number {
    let total = 0;
    for (const s of this.shifts.get(path) ?? []) {
      if (s.at < baseIndex) total += s.delta;
    }
    return total;
  }

  edit(
    note: VaultNote,
    bodyLine: number,
    change: (line: string) => string,
    anyState = false,
    child?: ChildBulletChange,
  ): string | null {
    let file = this.files.get(note.path);
    if (!file) {
      const disk = this.tree.text(note.path);
      this.originals[note.path] ??= disk;
      file = (this.overlay[note.path] ?? disk).split('\n');
      this.files.set(note.path, file);
      this.baseLengths.set(note.path, file.length);
    }

    const baseIndex =
      this.baseLengths.get(note.path)! -
      note.body.split('\n').length +
      bodyLine;
    const i = baseIndex + this.shiftBefore(note.path, baseIndex);
    const raw = file[i] ?? '';
    if (!(anyState ? /^\s*[-*+]\s+\[.\]/ : OPEN_CHECKBOX).test(raw))
      return `line ${i + 1} of ${note.path} is not ${anyState ? 'a' : 'an open'} task`;

    const cr = raw.endsWith('\r') ? '\r' : '';
    const before = cr ? raw.slice(0, -1) : raw;
    const after = change(before);

    let childIndex = -1;
    let beforeChild: string | null = null;
    let afterChild: string | null = null;
    let childChanged = false;
    if (child) {
      const taskIndent = before.match(/^(\s*)/)?.[1] ?? '';
      const baseWidth = indentWidth(taskIndent);
      for (let j = i + 1; j < file.length; j++) {
        const line = file[j].replace(/\r$/, '');
        if (!line.trim() || /^#{1,6}\s/.test(line)) break;
        const ws = line.match(/^(\s*)/)?.[1] ?? '';
        if (indentWidth(ws) <= baseWidth) break;
        if (child.pattern.test(line)) {
          childIndex = j;
          beforeChild = line;
          break;
        }
      }
      if (child.line !== null) {
        const childIndent =
          beforeChild?.match(/^(\s*)/)?.[1] ?? `${taskIndent}\t`;
        afterChild = `${childIndent}${child.line}`;
        if (childIndex >= 0) {
          if (afterChild !== beforeChild) {
            file[childIndex] = afterChild + cr;
            childChanged = true;
          }
        } else {
          file.splice(i + 1, 0, afterChild + cr);
          const list = this.shifts.get(note.path) ?? [];
          list.push({ at: baseIndex, delta: 1 });
          this.shifts.set(note.path, list);
          childChanged = true;
        }
      } else if (childIndex >= 0) {
        file.splice(childIndex, 1);
        const list = this.shifts.get(note.path) ?? [];
        list.push({ at: baseIndex, delta: -1 });
        this.shifts.set(note.path, list);
        childChanged = true;
      }
    }

    if (after !== before) file[i] = after + cr;

    if (after !== before || childChanged) {
      const beforeLines =
        childChanged && beforeChild !== null ? [before, beforeChild] : [before];
      const afterLines =
        childChanged && afterChild !== null ? [after, afterChild] : [after];
      this.edits.push({
        note: note.path,
        line: bodyLine,
        fileLine: i + 1,
        before: beforeLines.join('\n'),
        after: afterLines.join('\n'),
      });
    }
    return null;
  }

  contentOf(path: string): string | null {
    return this.edits.some((e) => e.note === path)
      ? this.files.get(path)!.join('\n')
      : null;
  }

  writes(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const note of new Set(this.edits.map((e) => e.note)))
      out[note] = this.contentOf(note)!;
    return out;
  }
}

const SCHEDULED_DATE = /⏳\uFE0F?\s*\d{4}-\d{2}-\d{2}/;

export const scheduleLine = (line: string, day: string) =>
  SCHEDULED_DATE.test(line)
    ? line.replace(SCHEDULED_DATE, `⏳ ${day}`)
    : insertBeforeBlockId(line, ` ⏳ ${day}`);

export function checkTaskIds(
  p: Planning,
  inputs: { what: string; id?: string; blockedBy?: string[] }[],
): string[] {
  const errors: string[] = [];
  const known = new Set(
    p.tasks.map((t) => t.id).filter((x): x is string => !!x),
  );
  const fresh = new Set<string>();
  for (const t of inputs) {
    if (t.id === undefined) continue;
    if (!/^[A-Za-z0-9_-]+$/.test(t.id))
      errors.push(
        `${t.what}: id "${t.id}" may hold only letters, digits, - and _`,
      );
    else if (known.has(t.id) || fresh.has(t.id))
      errors.push(`${t.what}: id "${t.id}" is already used`);
    fresh.add(t.id);
  }
  for (const t of inputs)
    for (const b of t.blockedBy ?? []) {
      if (!known.has(b) && !fresh.has(b))
        errors.push(
          `${t.what}: blocked by "${b}", which no task has as its 🆔`,
        );
    }
  return errors;
}

export function applyFields(
  line: TaskLine,
  f: TaskFields & { scheduled?: string | null },
  what: string,
): string[] {
  const errors: string[] = [];
  if (f.priority !== undefined) {
    if (!['highest', 'high', 'medium', 'low', 'lowest'].includes(f.priority))
      errors.push(
        `${what}: priority "${f.priority}" is not highest, high, medium, low or lowest`,
      );
    else line.set('priority', f.priority);
  }
  if (f.recurrence !== undefined) {
    if (!isRecurrence(f.recurrence))
      errors.push(
        `${what}: recurrence "${f.recurrence}" is not a Tasks rule such as "every week on Monday"`,
      );
    else line.set('recurrence', f.recurrence.trim());
  }
  if (f.id !== undefined) line.set('id', f.id);
  if (f.blockedBy?.length) line.set('blockedBy', f.blockedBy.join(','));
  if (f.scheduled) line.set('scheduled', f.scheduled);
  return errors;
}

export function wikilinkTo(
  resolver: ReturnType<typeof noteResolver>,
  from: string,
  target: string,
): string {
  const name = posix.basename(target, '.md');
  return resolver.resolve(from, { kind: 'wikilink', target: name }) === target
    ? `[[${name}]]`
    : `[[${target.slice(0, -3)}|${name}]]`;
}

export function insertBeforeBlockId(line: string, text: string): string {
  const m = line.match(/\s\^[A-Za-z0-9-]+\s*$/);
  return m
    ? `${line.slice(0, m.index)}${text}${line.slice(m.index)}`
    : `${line.replace(/\s+$/, '')}${text}`;
}
