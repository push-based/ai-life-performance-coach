import {
  EXPRESSION_STATUSES,
  EXPRESSION_TYPE,
} from '../expression/expression.js';
import {
  AREA_PROFILE_TYPE,
  COURSE_STATUSES,
  COURSE_TYPE,
  isCourseLessonPath,
  LESSON_STATUSES,
  SKILL_STATUSES,
  SKILL_TYPE,
} from '../learning/learning.js';
import { PARA_FOLDERS } from '../note/para.js';
import type { FrontmatterParser } from '../note/md.js';
import {
  SLIDE_STATUSES,
  SLIDE_TYPE,
  slideWriteProblems,
} from '../presentation/presentation.js';
import {
  READING_ITEM_STATUSES,
  READING_ITEM_TYPE,
} from '../reading-library/reading-library.js';
import {
  isProjectNotePath,
  isWorkstreamPath,
  planOf,
  STATUSES,
  WORKSTREAM_STATUSES,
} from './plan-paths.js';
import { TaskLine } from './task-line.js';

const CHECKBOX = /^\s*[-*+]\s+\[.\]\s+/;
const HEADING = /^(#{1,6})\s+(.*?)\s*$/;
const DATE_SIGNIFIERS: Record<string, string> = {
  '➕': 'created',
  '🛫': 'start',
  '⏳': 'scheduled',
  '📅': 'due',
  '❌': 'cancelled',
  '✅': 'done',
};
const SINGLE_SIGNIFIERS = [
  '🆔',
  '⛔',
  '🔁',
  '🏁',
  ...Object.keys(DATE_SIGNIFIERS),
];
const PRIORITY = /[🔺⏫🔼🔽⏬]/gu;
const SIZE_TAG = /(?:^|\s)#[SML](?=\s|$)/g;
const TAGS = /(?:^|\s)#[^\s#]+/g;
const LINK = /\[\[[^\]]+\]\]/;
const GOAL_LEVELS = new Set(['year', 'quarter', 'month', 'week']);

function isRealDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function count(text: string, needle: string): number {
  return text.split(needle).length - 1;
}

function newLines(before: string | null, after: string): Set<number> {
  const left = new Map<string, number>();
  for (const line of (before ?? '').split('\n'))
    left.set(line, (left.get(line) ?? 0) + 1);
  const out = new Set<number>();
  after.split('\n').forEach((line, i) => {
    const n = left.get(line) ?? 0;
    if (n > 0) left.set(line, n - 1);
    else out.add(i);
  });
  return out;
}

export function taskLineProblems(line: string): string[] {
  const task = TaskLine.parse(line);
  if (!task) return [];
  const problems: string[] = [];
  const text = task.description.replace(TAGS, ' ').replace(LINK, 'link').trim();
  if (!text) problems.push('has no text');
  for (const emoji of SINGLE_SIGNIFIERS)
    if (count(line, emoji) > 1) problems.push(`has ${emoji} more than once`);
  if ((line.match(PRIORITY) ?? []).length > 1)
    problems.push('has more than one priority');
  if (
    (task.description.match(SIZE_TAG) ?? []).length +
      (task.tails.match(SIZE_TAG) ?? []).length >
    1
  )
    problems.push('has more than one size');
  for (const [emoji, field] of Object.entries(DATE_SIGNIFIERS)) {
    if (!line.includes(emoji)) continue;
    const after = line.slice(line.indexOf(emoji) + emoji.length).trim();
    const value = after.split(/\s/)[0] ?? '';
    if (!isRealDay(value))
      problems.push(
        `has a ${field} date "${value}" that is not a real YYYY-MM-DD day`,
      );
  }
  return problems;
}

function frontmatterBlock(text: string): string | null {
  if (!text.startsWith('---\n')) return null;
  const end = text.indexOf('\n---', 4);
  return end < 0 ? text : text.slice(0, end + 4);
}

function frontmatterProblems(
  path: string,
  text: string,
  parse: FrontmatterParser,
): string[] {
  let data: Record<string, unknown>;
  try {
    data = (parse(text).data ?? {}) as Record<string, unknown>;
  } catch {
    return ['its frontmatter does not parse'];
  }
  const problems: string[] = [];
  const type = data['type'];
  const statuses =
    type === EXPRESSION_TYPE
      ? EXPRESSION_STATUSES
      : type === SLIDE_TYPE
        ? SLIDE_STATUSES
        : type === AREA_PROFILE_TYPE
          ? null
          : type === SKILL_TYPE
            ? SKILL_STATUSES
            : type === READING_ITEM_TYPE
              ? READING_ITEM_STATUSES
              : type === COURSE_TYPE || data['raw_role'] === 'course-index'
                ? COURSE_STATUSES
                : data['raw_role'] === 'lesson' || isCourseLessonPath(path)
                  ? LESSON_STATUSES
                  : isWorkstreamPath(path)
                    ? WORKSTREAM_STATUSES
                    : isProjectNotePath(path) ||
                        path.startsWith(`${PARA_FOLDERS.areas}/`)
                      ? STATUSES
                      : null;
  const status = data['status'];
  if (
    statuses &&
    status !== undefined &&
    status !== null &&
    !(statuses as readonly string[]).includes(String(status))
  )
    problems.push(
      `its status "${String(status)}" is not one of ${statuses.join(', ')}`,
    );
  const deadline = data['deadline'];
  if (
    deadline !== undefined &&
    deadline !== null &&
    !(typeof deadline === 'string' && isRealDay(deadline)) &&
    !(deadline instanceof Date)
  )
    problems.push(
      `its deadline "${String(deadline)}" is not a real YYYY-MM-DD day`,
    );
  return problems;
}

export function checkNoteWrite(
  path: string,
  before: string | null,
  after: string,
  parse: FrontmatterParser,
): string[] {
  const problems: string[] = [];
  const fresh = newLines(before, after);
  const plan = planOf(path);
  const goals = plan !== null && GOAL_LEVELS.has(plan.level);
  let heading = '';
  after.split('\n').forEach((line, i) => {
    const h = line.match(HEADING);
    if (h) heading = h[2];
    if (!fresh.has(i) || !CHECKBOX.test(line)) return;
    const where = `${path} line ${i + 1}`;
    for (const p of taskLineProblems(line))
      problems.push(`${where}: the task ${p}`);
    if (goals && heading === 'Goals') {
      const head = line.split('↑')[0];
      if (!LINK.test(head))
        problems.push(
          `${where}: the goal links no project, workstream or area before its ↑ parent`,
        );
    }
  });
  const fm = frontmatterBlock(after);
  if (fm !== null && fm !== frontmatterBlock(before ?? ''))
    for (const p of frontmatterProblems(path, after, parse))
      problems.push(`${path}: ${p}`);
  for (const p of slideWriteProblems(path, before, after, parse)) {
    if (!problems.includes(p)) problems.push(p);
  }
  return problems;
}
