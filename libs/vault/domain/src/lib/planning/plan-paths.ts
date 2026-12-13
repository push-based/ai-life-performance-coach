import { posix } from '@ai-coach/util-path';
import { PARA_FOLDERS, PLANS_ROOT } from '../note/para.js';

export const WORKSTREAMS_FOLDER = 'Workstreams';
export const COMPLETED_FOLDER = 'Completed';
export const PACKETS_FOLDER = 'Intermediate Packets';
export const WORKSTREAM_MAIN_NOTE = 'tasks.md';

export function isWorkstreamPath(relPath: string): boolean {
  const parts = relPath.split('/');
  return (
    (parts[0] === PARA_FOLDERS.projects || parts[0] === PARA_FOLDERS.archive) &&
    parts.length > 3 &&
    (parts[2] === WORKSTREAMS_FOLDER || parts[2] === COMPLETED_FOLDER)
  );
}

export function workstreamMainNotePath(relPath: string): string | null {
  if (!isWorkstreamPath(relPath)) return null;
  const parts = relPath.split('/');
  if (parts.length === 4) return relPath;
  return posix.join(
    parts[0],
    parts[1],
    parts[2],
    parts[3],
    WORKSTREAM_MAIN_NOTE,
  );
}

export function folderWorkstreamOf(relPath: string): string | null {
  const parts = relPath.split('/');
  return isWorkstreamPath(relPath) &&
    parts.length === 5 &&
    parts[4] === WORKSTREAM_MAIN_NOTE
    ? parts[3]
    : null;
}

export function completedWorkstreamMove(
  relPath: string,
): { from: string; to: string; dir: boolean } | null {
  const parts = relPath.split('/');
  if (parts[0] !== PARA_FOLDERS.projects || parts[2] !== WORKSTREAMS_FOLDER)
    return null;
  if (parts.length === 4 && relPath.endsWith('.md'))
    return {
      from: relPath,
      to: posix.join(parts[0], parts[1], COMPLETED_FOLDER, parts[3]),
      dir: false,
    };
  if (parts.length === 5 && parts[4] === WORKSTREAM_MAIN_NOTE)
    return {
      from: posix.join(parts[0], parts[1], WORKSTREAMS_FOLDER, parts[3]),
      to: posix.join(parts[0], parts[1], COMPLETED_FOLDER, parts[3]),
      dir: true,
    };
  return null;
}

export function isProjectNotePath(relPath: string): boolean {
  const parts = relPath.split('/');
  return (
    (parts[0] === PARA_FOLDERS.projects || parts[0] === PARA_FOLDERS.archive) &&
    parts.length === 3 &&
    parts[2] === `${parts[1]}.md`
  );
}

export function isPlanPath(relPath: string): boolean {
  return relPath.startsWith(`${PLANS_ROOT}/`);
}

export const PLAN_TEMPLATES = `${PLANS_ROOT}/Templates`;

export function isPlanTemplatePath(relPath: string): boolean {
  return relPath.startsWith(`${PLAN_TEMPLATES}/`);
}

export const PLAN_LEVELS = {
  year: 'Yearly',
  quarter: 'Quarterly',
  month: 'Monthly',
  week: 'Weekly',
  day: 'Daily',
} as const;
export type PlanLevel = keyof typeof PLAN_LEVELS;

const PERIOD: Record<PlanLevel, RegExp> = {
  year: /^\d{4}$/,
  quarter: /^\d{4}-Q[1-4]$/,
  month: /^\d{4}-(0[1-9]|1[0-2])$/,
  week: /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/,
  day: /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
};

export const STATUSES = ['todo', 'in-progress', 'blocked', 'done'] as const;
export type Status = (typeof STATUSES)[number];

export const WORKSTREAM_STATUSES = [
  'draft',
  'ready',
  'in-progress',
  'finished',
  'migrated',
] as const;
export type WorkstreamStatus = (typeof WORKSTREAM_STATUSES)[number];

export function parseWorkstreamStatus(value: unknown): WorkstreamStatus | null {
  if (typeof value !== 'string') return null;
  if ((WORKSTREAM_STATUSES as readonly string[]).includes(value))
    return value as WorkstreamStatus;
  if (value === 'todo') return 'ready';
  if (value === 'done') return 'finished';
  return null;
}

export const WORKSTREAM_KINDS = ['repeatable', 'milestone'] as const;
export type WorkstreamKind = (typeof WORKSTREAM_KINDS)[number];

export function parseWorkstreamKind(value: unknown): WorkstreamKind | null {
  if (typeof value !== 'string') return null;
  return (WORKSTREAM_KINDS as readonly string[]).includes(value)
    ? (value as WorkstreamKind)
    : null;
}

export const SIZE_WEIGHTS = { S: 1, M: 3, L: 8 } as const;
export type Size = keyof typeof SIZE_WEIGHTS;

export interface PlanRef {
  level: PlanLevel;
  period: string;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const monthFolder = (month: number): string =>
  `${month}-${MONTH_NAMES[month - 1]}`;

export const planPathOf = (p: PlanRef): string =>
  p.level === 'day'
    ? posix.join(
        PLANS_ROOT,
        PLAN_LEVELS.day,
        p.period.slice(0, 4),
        monthFolder(Number(p.period.slice(5, 7))),
        `${p.period}.md`,
      )
    : posix.join(PLANS_ROOT, PLAN_LEVELS[p.level], `${p.period}.md`);

export const isPeriodName = (level: PlanLevel, name: string): boolean =>
  PERIOD[level].test(name);

export function flatDay(path: string): string | null {
  const parts = path.split('/');
  if (
    parts.length !== 3 ||
    parts[0] !== PLANS_ROOT ||
    parts[1] !== PLAN_LEVELS.day ||
    !path.endsWith('.md')
  )
    return null;
  const period = parts[2].slice(0, -3);
  return isPeriodName('day', period)
    ? planPathOf({ level: 'day', period })
    : null;
}

export function planOf(path: string): PlanRef | null {
  const parts = path.split('/');
  if (parts[0] !== PLANS_ROOT || !path.endsWith('.md')) return null;
  const level = (Object.keys(PLAN_LEVELS) as PlanLevel[]).find(
    (l) => PLAN_LEVELS[l] === parts[1],
  );
  if (!level) return null;
  const ref = { level, period: posix.basename(path, '.md') };
  return isPeriodName(level, ref.period) &&
    (planPathOf(ref) === path || flatDay(path))
    ? ref
    : null;
}

export function planPathIn(p: PlanRef, has: (path: string) => boolean): string {
  const path = planPathOf(p);
  const flat = posix.join(PLANS_ROOT, PLAN_LEVELS.day, `${p.period}.md`);
  return p.level === 'day' && !has(path) && has(flat) ? flat : path;
}
