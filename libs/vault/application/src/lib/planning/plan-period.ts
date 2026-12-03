import {
  habitKey,
  HABITS_HEADING,
  isHabitDue,
  noteResolver,
  PARENT_LEVEL,
  parseTasks,
  type Period,
  periodOf,
  planning,
  type Planning,
  planPathIn,
  planPathOf,
  type Size,
  SIZE_WEIGHTS,
  TaskLine,
  type VaultNote,
  VaultTree,
} from '@ai-coach/vault-domain';
import type { NoteStore } from '../ports/note-store.js';
import { addToSection, type NoteEdit } from '../shared/note-edits.js';
import { templateFor } from '../shared/plan-templates.js';
import { executeWrites, type NoteWrites } from '../shared/writes.js';
import {
  applyFields,
  checkTaskIds,
  scheduleLine,
  slug,
  type TaskFields,
  TaskLineEditor,
  wikilinkTo,
} from './task-line-editor.js';

export interface GoalInput {
  text: string;
  link?: string;
  links?: string[];
  size?: Size;
  parent?: string;
}

export interface AdHocInput extends TaskFields {
  text: string;
  link?: string;
  links?: string[];
  size?: Size;
  date?: string;
}

export interface ScheduleInput {
  note: string;
  task: string;
  date?: string;
}

export interface PlanPeriodInput {
  period: string;
  goals?: GoalInput[];
  adHoc?: AdHocInput[];
  schedule?: ScheduleInput[];
}

export interface PlanPeriodPlan {
  plan: string;
  period: Period | null;
  creates: boolean;
  content: string;
  goalIds: { text: string; id: string }[];
  edits: NoteEdit[];
  habits: string[];
  errors: string[];
  warnings: string[];
  originals: Record<string, string>;
  writes: Record<string, string>;
}

function addHabitChecks(content: string, checks: string[]): string {
  if (!checks.length) return content;
  const all = content.split('\n');
  const heading = (name: string) =>
    all.findIndex(
      (l) =>
        /^#{1,6}\s/.test(l) &&
        l
          .replace(/^#+\s*/, '')
          .trim()
          .toLowerCase() === name.toLowerCase(),
    );
  if (heading(HABITS_HEADING) >= 0)
    return addToSection(content, HABITS_HEADING, checks);
  const adHoc = heading('Ad-hoc');
  if (adHoc < 0) return addToSection(content, HABITS_HEADING, checks);
  return [
    ...all.slice(0, adHoc),
    `## ${HABITS_HEADING}`,
    '',
    ...checks,
    '',
    ...all.slice(adHoc),
  ].join('\n');
}

export function planPeriod(
  tree: VaultTree,
  notes: VaultNote[],
  input: PlanPeriodInput,
  overlay: Record<string, string> = {},
): PlanPeriodPlan {
  const period = periodOf(input.period);
  const out: PlanPeriodPlan = {
    plan: '',
    period,
    creates: false,
    content: '',
    goalIds: [],
    edits: [],
    habits: [],
    errors: [],
    warnings: [],
    originals: {},
    writes: {},
  };
  if (!period) {
    out.errors.push(
      `"${input.period}" is not a period: use YYYY, YYYY-Qn, YYYY-MM, YYYY-Www or YYYY-MM-DD`,
    );
    return out;
  }
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const path = planPathIn(period, (x) => byPath.has(x) || x in overlay);
  out.plan = path;
  const p: Planning = planning(tree, notes);
  const resolver = noteResolver(notes);

  const owners = new Map<string, string>();
  for (const pr of p.projects) {
    if (pr.note) owners.set(pr.note, pr.name);
    for (const w of pr.workstreams)
      for (const n of w.notes) owners.set(n, `${pr.name} → ${w.name}`);
  }
  for (const a of p.areas) for (const n of a.notes) owners.set(n, a.name);

  const linkFor = (what: string, link: string | undefined): string | null => {
    if (!link) {
      out.errors.push(
        `${what}: give the project, workstream or area it counts for as link or the first of links`,
      );
      return null;
    }
    const target = resolver.resolve(path, {
      kind: 'wikilink',
      target: link.replace(/\.md$/, ''),
    });
    if (!target || !owners.has(target)) {
      out.errors.push(
        `${what}: "${link}" is not a project note, workstream note or area note`,
      );
      return null;
    }
    return wikilinkTo(resolver, path, target);
  };

  const linksFor = (
    what: string,
    x: { link?: string; links?: string[] },
  ): string | null => {
    const [owner, ...more] = x.link
      ? [x.link, ...(x.links ?? [])]
      : (x.links ?? []);
    const first = linkFor(what, owner);
    const rest = more.map((l) => {
      const target = resolver.resolve(path, {
        kind: 'wikilink',
        target: l.replace(/\.md$/, ''),
      });
      if (!target) out.errors.push(`${what}: no note "${l}" to link`);
      return target ? wikilinkTo(resolver, path, target) : null;
    });
    return first === null || rest.includes(null)
      ? null
      : [first, ...rest].join(' ');
  };

  const inPeriod = (what: string, date: string | undefined) => {
    const d = date ?? period.start;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d < period.start || d > period.end) {
      out.errors.push(
        `${what}: ${date} is not a day in ${period.period} (${period.start} to ${period.end})`,
      );
      return null;
    }
    return d;
  };

  const meta = (size: Size | undefined) => {
    if (size && !(size in SIZE_WEIGHTS)) {
      out.errors.push(`size "${size}" is not one of S, M, L`);
      return '';
    }
    return size ? ` #${size}` : '';
  };

  const existing = byPath.get(path);
  out.creates = !existing && overlay[path] === undefined;
  const original = existing ? tree.text(path) : null;
  let content =
    overlay[path] ??
    original ??
    templateFor(tree, period.level).replace(/\{\{title\}\}/g, period.period);
  if (original !== null) out.originals[path] = original;

  const goals = input.goals ?? [];
  if (goals.length && period.level === 'day')
    out.errors.push(
      'a day plan holds no goals; add the work as ad-hoc tasks or schedule tasks into it',
    );
  const taken = new Set(
    parseTasks(path, content)
      .map((t) => t.blockId)
      .filter(Boolean),
  );
  const parentLevel = PARENT_LEVEL[period.level];
  const goalLines: string[] = [];
  for (const g of period.level === 'day' ? [] : goals) {
    const link = linksFor(`goal "${g.text}"`, g);
    let parent = '';
    if (g.parent) {
      const m = g.parent.match(/^([^#]+)#\^([A-Za-z0-9-]+)$/);
      const pp = m ? periodOf(m[1]) : null;
      if (!m || !pp)
        out.errors.push(
          `goal "${g.text}": parent "${g.parent}" is not <period>#^<block id>`,
        );
      else if (pp.level !== parentLevel)
        out.errors.push(
          `goal "${g.text}": a ${period.level} goal's parent is a ${parentLevel ?? 'nothing'} goal, not a ${pp.level} goal`,
        );
      else {
        const parentPlan = byPath.get(planPathOf(pp));
        const found =
          parentPlan &&
          parseTasks(parentPlan.path, parentPlan.body, pp).some(
            (t) => t.goal && t.blockId === m[2],
          );
        if (!found)
          out.errors.push(
            `goal "${g.text}": no goal ^${m[2]} in ${planPathOf(pp)}`,
          );
        else {
          if (pp.end < period.start || pp.start > period.end)
            out.warnings.push(
              `goal "${g.text}": ${pp.period} does not overlap ${period.period}`,
            );
          parent = ` ↑ [[${pp.period}#^${m[2]}]]`;
        }
      }
    } else if (parentLevel) {
      out.warnings.push(`goal "${g.text}" has no parent goal`);
    }
    let id = slug(g.text);
    for (let i = 2; taken.has(id); i++) id = `${slug(g.text)}-${i}`;
    taken.add(id);
    out.goalIds.push({ text: g.text, id });
    if (link !== null)
      goalLines.push(`- [ ] ${g.text} ${link}${meta(g.size)}${parent} ^${id}`);
  }

  const adHocLines: string[] = [];
  out.errors.push(
    ...checkTaskIds(
      p,
      (input.adHoc ?? []).map((t) => ({
        what: `task "${t.text}"`,
        id: t.id,
        blockedBy: t.blockedBy,
      })),
    ),
  );
  for (const t of input.adHoc ?? []) {
    const what = `task "${t.text}"`;
    const link = linksFor(what, t);
    const day = t.date === undefined ? null : inPeriod(what, t.date);
    const line = TaskLine.create('', `${t.text} ${link ?? ''}${meta(t.size)}`);
    out.errors.push(...applyFields(line, { ...t, scheduled: day }, what));
    if (link !== null) adHocLines.push(line.toString());
  }

  const editor = new TaskLineEditor(tree, out.originals, overlay);
  for (const s of input.schedule ?? []) {
    const n = byPath.get(s.note) ?? byPath.get(`${s.note}.md`);
    if (!n) {
      out.errors.push(`schedule: no note ${s.note}`);
      continue;
    }
    if (!p.tasks.some((t) => t.note === n.path)) {
      out.errors.push(`schedule: ${n.path} is not in a project, area or plan`);
      continue;
    }
    const want = s.task.toLowerCase();
    const hits = parseTasks(n.path, n.body).filter(
      (t) => t.state === 'open' && t.text.toLowerCase().includes(want),
    );
    if (hits.length !== 1) {
      out.errors.push(
        `schedule: ${hits.length ? `${hits.length} open tasks` : 'no open task'} in ${n.path} match "${s.task}"${hits.length ? `: ${hits.map((h) => h.text).join('; ')}` : ''}`,
      );
      continue;
    }
    const day = inPeriod(`schedule "${s.task}"`, s.date);
    if (!day) continue;
    const count = editor.edits.length;
    const err = editor.edit(n, hits[0].line, (line) => scheduleLine(line, day));
    if (err) out.errors.push(`schedule: ${err}`);
    else if (editor.edits.length === count)
      out.warnings.push(
        `schedule: "${hits[0].text}" is already scheduled on ${day}`,
      );
  }
  out.edits = editor.edits;
  Object.assign(out.writes, editor.writes());

  content = addToSection(
    addToSection(editor.contentOf(path) ?? content, 'Goals', goalLines),
    'Ad-hoc',
    adHocLines,
  );
  if (period.level === 'day') {
    const checked = parseTasks(path, content, period)
      .filter((t) => t.habit)
      .map((t) => {
        const first = t.links[0];
        return {
          key: habitKey(t.text),
          note: first ? resolver.resolve(path, first) : null,
        };
      });
    for (const h of p.habits) {
      if (!isHabitDue(h.rule, period.start)) continue;
      if (checked.some((c) => c.key === habitKey(h.text) && c.note === h.note))
        continue;
      out.habits.push(`- [ ] ${h.text} ${wikilinkTo(resolver, path, h.note)}`);
    }
    content = addHabitChecks(content, out.habits);
  }
  out.content = content;
  if (original === null || content !== original) out.writes[path] = content;

  return out;
}

export const executePlanPeriod = (store: NoteStore, plan: PlanPeriodPlan) =>
  executeWrites(store, { ...plan, created: plan.creates ? [plan.plan] : [] });

export interface DayInput {
  adHoc?: AdHocInput[];
  schedule?: ScheduleInput[];
}

export interface PlanDaysPlan extends NoteWrites {
  days: Omit<PlanPeriodPlan, 'originals' | 'writes' | 'errors'>[];
  warnings: string[];
}

export function planDays(
  tree: VaultTree,
  notes: VaultNote[],
  days: Record<string, DayInput>,
): PlanDaysPlan {
  const out: PlanDaysPlan = {
    days: [],
    errors: [],
    warnings: [],
    originals: {},
    writes: {},
    created: [],
  };
  const names = Object.keys(days).sort();
  if (!names.length) out.errors.push('give at least one day');
  for (const day of names) {
    const period = periodOf(day);
    if (!period || period.level !== 'day') {
      out.errors.push(`"${day}" is not a day: use YYYY-MM-DD`);
      continue;
    }
    const plan = planPeriod(
      tree,
      notes,
      { period: day, adHoc: days[day].adHoc, schedule: days[day].schedule },
      out.writes,
    );
    const { originals, writes, errors, ...shown } = plan;
    out.errors.push(...errors.map((e) => `${day}: ${e}`));
    out.warnings.push(...plan.warnings.map((w) => `${day}: ${w}`));
    for (const [k, v] of Object.entries(originals)) out.originals[k] ??= v;
    Object.assign(out.writes, writes);
    if (plan.creates && writes[plan.plan] !== undefined)
      out.created.push(plan.plan);
    out.days.push(shown);
  }
  return out;
}
