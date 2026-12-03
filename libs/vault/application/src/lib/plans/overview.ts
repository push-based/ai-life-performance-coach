import {
  isHabitDue,
  type Area,
  type Habit,
  type OwnedTask,
  type Owner,
  type Planning,
  type Project,
  type Workstream,
} from '@ai-coach/vault-domain';
import { periodOf, type Period } from './periods.js';

export type PlanningOverviewScope = 'all' | 'period' | 'tasks';

export interface PlanningOverviewOptions {
  period?: string;
  project?: string;
  workstream?: string;
  area?: string;
  scope?: PlanningOverviewScope;
}

export interface OverviewHabit {
  text: string;
  rule: string;
  note: string;
  line: number;
  owner: Owner;
}

export interface OverviewTask {
  note: string;
  line: number;
  text: string;
  state: OwnedTask['state'];
  owner: Owner;
  size: OwnedTask['size'];
  scheduled: OwnedTask['scheduled'];
  doneOn: OwnedTask['doneOn'];
  priority: OwnedTask['priority'];
  slipped: OwnedTask['slipped'];
  recurrence: OwnedTask['recurrence'];
  id: OwnedTask['id'];
  blockedBy: OwnedTask['blockedBy'];
  blockId: OwnedTask['blockId'];
  goal?: true;
  parent?: OwnedTask['parent'];
}

export type OverviewProject = Omit<
  Project,
  'packets' | 'archived' | 'workstreams'
> & {
  workstreams: Omit<Workstream, 'notes'>[];
};

export type OverviewArea = Omit<Area, 'notes'>;

export interface OverviewPeriodSlice {
  period: Period;
  goals: OverviewTask[];
  habitsDue?: OverviewHabit[];
  habitChecks?: OverviewTask[];
  scheduled: OverviewTask[];
  overdue: OverviewTask[];
  parentGoals: OverviewTask[];
}

export type PlanningOverview =
  | (OverviewPeriodSlice & { warnings: string[] })
  | (Partial<OverviewPeriodSlice> & {
      projects: OverviewProject[];
      areas?: OverviewArea[];
      openTasks: Record<string, unknown>[];
      habits: OverviewHabit[];
      warnings: string[];
    })
  | (Partial<OverviewPeriodSlice> & {
      projects: OverviewProject[];
      areas: OverviewArea[];
      plans: string[];
      openTasks: OverviewTask[];
      habits: OverviewHabit[];
      warnings: string[];
    });

const LEVELS = ['year', 'quarter', 'month', 'week', 'day'] as const;

const projectHabit = (h: Habit): OverviewHabit => ({
  text: h.text,
  rule: h.rule,
  note: h.note,
  line: h.line,
  owner: h.owner,
});

const projectTask = (t: OwnedTask): OverviewTask => ({
  note: t.note,
  line: t.line,
  text: t.text,
  state: t.state,
  owner: t.owner,
  size: t.size,
  scheduled: t.scheduled,
  doneOn: t.doneOn,
  priority: t.priority,
  slipped: t.slipped,
  recurrence: t.recurrence,
  id: t.id,
  blockedBy: t.blockedBy,
  blockId: t.blockId,
  ...(t.goal ? { goal: true as const, parent: t.parent } : {}),
});

const compactTask = (t: OwnedTask): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(projectTask(t)).filter(
      ([, v]) => v !== null && (!Array.isArray(v) || v.length > 0),
    ),
  );

export function planningOverview(
  p: Planning,
  opts: PlanningOverviewOptions = {},
): PlanningOverview | { error: string } {
  const period = opts.period ? periodOf(opts.period) : null;
  if (opts.period && !period)
    return {
      error: `"${opts.period}" is not a period: use YYYY, YYYY-Qn, YYYY-MM, YYYY-Www or YYYY-MM-DD`,
    };
  if (opts.scope === 'period' && !period)
    return { error: "scope 'period' needs a period" };
  if (opts.scope === 'tasks' && !opts.project && !opts.area && !opts.workstream)
    return { error: "scope 'tasks' needs 'project', 'area', or 'workstream'" };

  const dayChecks =
    period?.level === 'day'
      ? p.tasks.filter((t) => t.habit && t.plan?.period === period.period)
      : [];
  const archived = new Set(
    p.projects.filter((x) => x.archived).map((x) => x.name),
  );
  const want = (t: Pick<OwnedTask, 'owner'>) =>
    !archived.has(t.owner.project ?? '') &&
    (!opts.project || t.owner.project === opts.project) &&
    (!opts.workstream || t.owner.workstream === opts.workstream) &&
    (!opts.area || t.owner.area === opts.area);

  const up = period ? LEVELS[LEVELS.indexOf(period.level) - 1] : undefined;
  const overlaps = (q: { start: string; end: string }) =>
    !!period && q.start <= period.end && q.end >= period.start;

  const ofPeriod: OverviewPeriodSlice | Record<string, never> = period
    ? {
        period,
        goals: p.tasks
          .filter((t) => t.goal && t.plan?.period === period.period)
          .map(projectTask),
        ...(period.level === 'day'
          ? {
              habitsDue: p.habits
                .filter((h) => isHabitDue(h.rule, period.start) && want(h))
                .map(projectHabit),
              habitChecks: dayChecks.filter(want).map(projectTask),
            }
          : {}),
        scheduled: p.tasks
          .filter(
            (t) =>
              !t.goal &&
              !t.habit &&
              t.scheduled &&
              t.scheduled >= period.start &&
              t.scheduled <= period.end &&
              want(t),
          )
          .map(projectTask),
        overdue: p.tasks
          .filter(
            (t) =>
              !t.goal &&
              !t.habit &&
              t.state === 'open' &&
              t.scheduled &&
              t.scheduled < period.start &&
              want(t),
          )
          .map(projectTask),
        parentGoals: up
          ? p.tasks
              .filter(
                (t) =>
                  t.goal &&
                  t.plan?.level === up &&
                  overlaps(periodOf(t.plan.period)!),
              )
              .map(projectTask)
          : [],
      }
    : {};

  if (opts.scope === 'period')
    return { ...(ofPeriod as OverviewPeriodSlice), warnings: p.warnings };

  const projects: OverviewProject[] = p.projects
    .filter((pr) => !pr.archived)
    .map(({ packets: _p, archived: _a, ...pr }) => ({
      ...pr,
      workstreams: pr.workstreams.map(({ notes: _n, ...w }) => w),
    }));
  const areas: OverviewArea[] = p.areas.map(({ notes: _n, ...a }) => a);

  if (opts.scope === 'tasks')
    return {
      projects: projects.filter(
        (pr) =>
          (!opts.project || pr.name === opts.project) &&
          (!opts.workstream ||
            pr.workstreams.some((w) => w.name === opts.workstream)),
      ),
      ...(opts.area
        ? { areas: areas.filter((a) => a.name === opts.area) }
        : {}),
      openTasks: p.tasks
        .filter((t) => t.state === 'open' && !t.goal && !t.habit && want(t))
        .map(compactTask),
      habits: p.habits.filter((h) => want(h)).map(projectHabit),
      ...ofPeriod,
      warnings: p.warnings,
    };

  return {
    projects,
    areas,
    plans: p.plans.map((x) => `${x.level}:${x.period}`).sort(),
    openTasks: p.tasks
      .filter((t) => t.state === 'open' && !t.goal && !t.habit && want(t))
      .map(projectTask),
    habits: p.habits.filter((h) => want(h)).map(projectHabit),
    ...ofPeriod,
    warnings: p.warnings,
  };
}
