import { posix } from '@ai-coach/util-path';
import type { VaultNote } from '../note/note.js';
import { PARA_FOLDERS, PLANS_ROOT } from '../note/para.js';
import { noteResolver } from '../vault/graph.js';
import type { VaultListing } from '../vault/listing.js';
import { HABIT_RULES, parseHabits } from './habits.js';
import { parseTasks } from './parse-tasks.js';
import {
  COMPLETED_FOLDER,
  flatDay,
  PACKETS_FOLDER,
  parseWorkstreamKind,
  parseWorkstreamStatus,
  PLAN_LEVELS,
  PLAN_TEMPLATES,
  planOf,
  type Status,
  STATUSES,
  WORKSTREAM_KINDS,
  WORKSTREAM_STATUSES,
  WORKSTREAM_MAIN_NOTE,
  WORKSTREAMS_FOLDER,
  type WorkstreamKind,
  type WorkstreamStatus,
} from './plan-paths.js';
import type {
  Area,
  Habit,
  OwnedTask,
  Owner,
  Plan,
  Planning,
  Project,
} from './planning-model.js';

function statusOf(
  note: VaultNote | undefined,
  warnings: string[],
): Status | null {
  const s = note?.frontmatter.status;
  if (s === undefined || s === null) return null;
  if (typeof s === 'string' && (STATUSES as readonly string[]).includes(s))
    return s as Status;
  warnings.push(
    `${note!.path}: status "${String(s)}" is not one of ${STATUSES.join(', ')}`,
  );
  return null;
}

function workstreamStatusOf(
  note: VaultNote | undefined,
  warnings: string[],
): WorkstreamStatus | null {
  const s = note?.frontmatter.status;
  if (s === undefined || s === null) return null;
  const parsed = parseWorkstreamStatus(s);
  if (parsed) return parsed;
  warnings.push(
    `${note!.path}: status "${String(s)}" is not one of ${WORKSTREAM_STATUSES.join(', ')}`,
  );
  return null;
}

function workstreamKindOf(
  note: VaultNote | undefined,
  warnings: string[],
): WorkstreamKind | null {
  const k = note?.frontmatter.kind;
  if (k === undefined || k === null) return null;
  const parsed = parseWorkstreamKind(k);
  if (parsed) return parsed;
  warnings.push(
    `${note!.path}: kind "${String(k)}" is not one of ${WORKSTREAM_KINDS.join(', ')}`,
  );
  return null;
}

const text = (v: unknown) =>
  typeof v === 'string' && v.trim()
    ? v.trim()
    : v instanceof Date
      ? v.toISOString().slice(0, 10)
      : null;

const under = (p: string, folder: string) => p.startsWith(`${folder}/`);

function units(
  listing: VaultListing,
  dir: string,
  notes: VaultNote[],
  skip: string[] = [],
  mainNote: (name: string) => string = (name) => `${name}.md`,
) {
  const folders = new Set(listing.dirsIn(dir));
  const names = new Set(
    [...folders, ...listing.mdIn(dir)].filter((n) => !skip.includes(n)),
  );
  const inDir = notes.filter((n) => under(n.path, dir));
  return [...names].sort().map((name) => {
    const folder = posix.join(dir, name);
    const single = `${folder}.md`;
    const own = `${folder}/${mainNote(name)}`;
    const isFolder = folders.has(name);
    const members = inDir
      .filter((n) => (isFolder && under(n.path, folder)) || n.path === single)
      .map((n) => n.path);
    const note = members.includes(own)
      ? own
      : members.includes(single)
        ? single
        : null;
    return { name, path: isFolder ? folder : single, note, notes: members };
  });
}

function buildProjects(
  listing: VaultListing,
  notes: VaultNote[],
  byPath: Map<string, VaultNote>,
  warnings: string[],
): Project[] {
  const project = (
    bucket: string,
    name: string,
    archived: boolean,
  ): Project => {
    const folder = posix.join(bucket, name);
    const notePath = `${folder}/${name}.md`;
    const pn = byPath.get(notePath);
    const ws = posix.join(folder, WORKSTREAMS_FOLDER);
    const completed = posix.join(folder, COMPLETED_FOLDER);
    if (!archived && !pn)
      warnings.push(`${folder}: no project note ${notePath}`);
    if (!archived)
      for (const dir of [ws, completed])
        for (const wsName of listing.dirsIn(dir)) {
          const main = posix.join(dir, wsName, WORKSTREAM_MAIN_NOTE);
          const old = posix.join(dir, wsName, `${wsName}.md`);
          if (!byPath.has(main) && byPath.has(old))
            warnings.push(
              `${old}: a folder workstream's main note is ${WORKSTREAM_MAIN_NOTE}; rename it to ${main}`,
            );
        }
    const activeUnits = units(
      listing,
      ws,
      notes,
      [],
      () => WORKSTREAM_MAIN_NOTE,
    );
    const completedUnits = units(
      listing,
      completed,
      notes,
      [],
      () => WORKSTREAM_MAIN_NOTE,
    );
    if (!archived) {
      const activeNames = new Set(activeUnits.map((u) => u.name.toLowerCase()));
      for (const u of completedUnits)
        if (activeNames.has(u.name.toLowerCase()))
          warnings.push(
            `${folder}: workstream "${u.name}" exists in both ${WORKSTREAMS_FOLDER}/ and ${COMPLETED_FOLDER}/`,
          );
    }
    const allUnits = [...activeUnits, ...completedUnits].sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
    );
    return {
      name,
      folder,
      note: pn ? notePath : null,
      status: statusOf(pn, archived ? [] : warnings),
      deadline: text(pn?.frontmatter.deadline),
      doneWhen: text(pn?.frontmatter.done_when),
      workstreams: allUnits.map((u) => {
        const wsNote = byPath.get(u.note ?? '');
        const kind = workstreamKindOf(wsNote, archived ? [] : warnings);
        return {
          ...u,
          project: name,
          status: workstreamStatusOf(wsNote, archived ? [] : warnings),
          ...(kind ? { kind } : {}),
        };
      }),
      packets: notes
        .filter((n) => under(n.path, posix.join(folder, PACKETS_FOLDER)))
        .map((n) => n.path),
      archived,
    };
  };
  const active = listing.dirsIn(PARA_FOLDERS.projects);
  const archivedNames = listing
    .dirsIn(PARA_FOLDERS.archive)
    .filter(
      (name) =>
        !active.includes(name) &&
        (byPath.has(posix.join(PARA_FOLDERS.archive, name, `${name}.md`)) ||
          listing
            .dirsIn(posix.join(PARA_FOLDERS.archive, name))
            .some((d) => d === WORKSTREAMS_FOLDER || d === COMPLETED_FOLDER)),
    );
  return [
    ...active.map((name) => project(PARA_FOLDERS.projects, name, false)),
    ...archivedNames.map((name) => project(PARA_FOLDERS.archive, name, true)),
  ];
}

function buildPlans(notes: VaultNote[], warnings: string[]): Plan[] {
  const plans: Plan[] = [];
  for (const n of notes) {
    if (!under(n.path, PLANS_ROOT) || under(n.path, PLAN_TEMPLATES)) continue;
    const ref = planOf(n.path);
    if (ref) plans.push({ ...ref, path: n.path, title: n.title });
    else
      warnings.push(
        `${n.path}: not a plan name; expected ${PLANS_ROOT}/<${Object.values(PLAN_LEVELS).join('|')}>/<period>.md, a day as ${PLANS_ROOT}/${PLAN_LEVELS.day}/<year>/<month number>-<month name>/YYYY-MM-DD.md`,
      );
    const grouped = flatDay(n.path);
    if (grouped)
      warnings.push(
        `${n.path}: a day plan outside its month's folder; init_vault moves it to ${grouped}`,
      );
  }
  return plans;
}

function buildOwnerIndex(
  notes: VaultNote[],
  projects: Project[],
  areas: Area[],
): Map<string, Owner> {
  const ownerByNote = new Map<string, Owner>();
  const projectByFolder = new Map(projects.map((p) => [p.folder, p]));
  for (const n of notes) {
    const p = projectByFolder.get(n.path.split('/').slice(0, 2).join('/'));
    if (p && !under(n.path, posix.join(p.folder, PACKETS_FOLDER)))
      ownerByNote.set(n.path, {
        project: p.name,
        workstream: null,
        area: null,
      });
  }
  for (const p of projects)
    for (const w of p.workstreams)
      for (const n of w.notes)
        ownerByNote.set(n, { project: p.name, workstream: w.name, area: null });
  for (const a of areas)
    for (const n of a.notes)
      ownerByNote.set(n, { project: null, workstream: null, area: a.name });
  return ownerByNote;
}

function buildOwnedTasks(
  notes: VaultNote[],
  ownerByNote: Map<string, Owner>,
  warnings: string[],
): OwnedTask[] {
  const resolver = noteResolver(notes);
  const none: Owner = { project: null, workstream: null, area: null };
  const tasks: OwnedTask[] = [];
  for (const n of notes) {
    const plan = planOf(n.path);
    if ((!plan && !ownerByNote.has(n.path)) || under(n.path, PLAN_TEMPLATES))
      continue;
    for (const t of parseTasks(n.path, n.body, plan)) {
      let owner = ownerByNote.get(n.path) ?? none;
      if (plan) {
        owner = none;
        for (const link of t.links) {
          const target = resolver.resolve(n.path, link);
          const o = target ? ownerByNote.get(target) : undefined;
          if (o) {
            owner = o;
            break;
          }
        }
        if (owner === none)
          warnings.push(
            `${n.path}:${t.line + 1}: "${t.text}" links no project, workstream or area`,
          );
        if (t.goal && plan.level !== 'year' && !t.parent)
          warnings.push(
            `${n.path}:${t.line + 1}: goal "${t.text}" links no parent goal`,
          );
      }
      tasks.push({ ...t, owner, plan });
    }
  }
  return tasks;
}

function buildHabits(
  notes: VaultNote[],
  projects: Project[],
  areas: Area[],
  ownerByNote: Map<string, Owner>,
  warnings: string[],
): Habit[] {
  const finished = new Set<string>();
  for (const pr of projects) {
    for (const w of pr.workstreams)
      if (pr.archived || w.status === 'finished' || w.status === 'migrated')
        w.notes.forEach((n) => finished.add(n));
    if (pr.archived)
      for (const n of notes) if (under(n.path, pr.folder)) finished.add(n.path);
  }
  for (const a of areas)
    if (a.status === 'done') a.notes.forEach((n) => finished.add(n));
  const habits: Habit[] = [];
  for (const n of notes) {
    const owner = ownerByNote.get(n.path);
    if (!owner || planOf(n.path) || finished.has(n.path)) continue;
    const found = parseHabits(n.body);
    for (const h of found.habits) habits.push({ ...h, note: n.path, owner });
    for (const h of found.invalid)
      warnings.push(
        `${n.path}:${h.line + 1}: habit "${h.text}" has the rule "${h.rule}"; use ${HABIT_RULES}`,
      );
  }
  return habits;
}

export function planning(listing: VaultListing, notes: VaultNote[]): Planning {
  const warnings: string[] = [];
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const projects = buildProjects(listing, notes, byPath, warnings);
  const areas: Area[] = units(listing, PARA_FOLDERS.areas, notes).map((u) => ({
    ...u,
    status: statusOf(byPath.get(u.note ?? ''), warnings),
  }));
  const plans = buildPlans(notes, warnings);
  const ownerByNote = buildOwnerIndex(notes, projects, areas);
  const tasks = buildOwnedTasks(notes, ownerByNote, warnings);
  const habits = buildHabits(notes, projects, areas, ownerByNote, warnings);
  return { projects, areas, plans, habits, tasks, warnings };
}
