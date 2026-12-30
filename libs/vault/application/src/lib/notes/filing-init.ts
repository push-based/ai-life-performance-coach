import { posix } from '@askesis/util-path';
import {
  classify,
  ASKESIS_ROOT,
  flatDay,
  PARA_BUCKETS,
  PARA_FOLDERS,
  type ParaBucket,
  PLAN_LEVELS,
  PLANS_ROOT,
  VaultTree,
  WORKSTREAMS_FOLDER,
} from '@askesis/vault-domain';
import { safeName } from '../shared/names.js';
import {
  hasOldPlanQueries,
  templatePath,
  TEMPLATES,
  TEMPLATES_FOLDER,
  upgradePlanLayout,
} from '../shared/plan-templates.js';
import {
  CANONICAL,
  emptyFilingPlan,
  filesIn,
  filesUnder,
  type FilingPlan,
  type InitOptions,
  isHidden,
  OLD_NOTES,
} from './filing-types.js';

const ALIAS: Record<ParaBucket, RegExp> = {
  inbox: /^\d*[\s._-]*inbox$/i,
  projects: /^\d*[\s._-]*projects?$/i,
  areas: /^\d*[\s._-]*areas?$/i,
  resources: /^\d*[\s._-]*resources?$/i,
  archive: /^\d*[\s._-]*archives?$/i,
};

const bucketOfAlias = (name: string) =>
  PARA_BUCKETS.find((b) => ALIAS[b].test(name)) ?? null;

function mapThrough(
  renames: { from: string; to: string }[],
  p: string,
): string {
  const r = renames.find((r) => p === r.from || p.startsWith(`${r.from}/`));
  return r ? r.to + p.slice(r.from.length) : p;
}

function unmap(renames: { from: string; to: string }[], p: string): string {
  const r = renames.find((r) => p === r.to || p.startsWith(`${r.to}/`));
  return r ? r.from + p.slice(r.to.length) : p;
}

function planPlanningLayout(
  tree: VaultTree,
  plan: FilingPlan,
  renames: { from: string; to: string }[],
  opts: InitOptions,
): void {
  const contents = (plan.contents ??= {});
  const planned = new Set(
    plan.actions.flatMap((a) => ('to' in a ? [a.to] : [])),
  );

  for (const folder of [
    PLANS_ROOT,
    ...Object.values(PLAN_LEVELS).map((l) => posix.join(PLANS_ROOT, l)),
    TEMPLATES_FOLDER,
  ]) {
    if (!tree.exists(folder)) plan.actions.push({ op: 'create', to: folder });
  }
  const dayFolder = posix.join(PLANS_ROOT, PLAN_LEVELS.day);
  for (const file of filesIn(tree, dayFolder)) {
    const from = posix.join(dayFolder, file);
    const to = flatDay(from);
    if (!to) continue;
    if (tree.exists(to)) plan.collisions.push(to);
    else plan.actions.push({ op: 'move', from, to });
  }
  for (const level of Object.keys(TEMPLATES) as (keyof typeof TEMPLATES)[]) {
    const to = templatePath(level);
    if (tree.exists(to)) continue;
    plan.actions.push({ op: 'write', to });
    contents[to] = TEMPLATES[level];
  }

  const movedTo = new Map(
    plan.actions.flatMap((a) => (a.op === 'move' ? [[a.from, a.to]] : [])),
  );
  const edited: string[] = [];
  for (const rel of tree.exists(PLANS_ROOT)
    ? filesUnder(tree, PLANS_ROOT)
    : []) {
    if (!rel.endsWith('.md')) continue;
    const from = posix.join(PLANS_ROOT, rel);
    const text = tree.text(from);
    const upgraded = upgradePlanLayout(text);
    if (upgraded) {
      const to = movedTo.get(from) ?? from;
      plan.actions.push({ op: 'update', to });
      contents[to] = upgraded;
    }
    if (hasOldPlanQueries(upgraded ?? text)) edited.push(from);
  }
  if (edited.length)
    plan.warnings.push(
      `plan queries left as they are, because they differ from the built-in ones: ${edited.join(', ')}`,
    );

  const projectsRoot = PARA_FOLDERS.projects;
  if (
    renames.some((r) => r.to === projectsRoot) ||
    !tree.exists(projectsRoot)
  ) {
    plan.warnings.push(
      `${projectsRoot} is created or renamed by this run; run init_vault again to write its missing project notes`,
    );
  } else {
    for (const name of tree.dirsIn(projectsRoot)) {
      const folder = posix.join(projectsRoot, name);
      const ws = posix.join(folder, WORKSTREAMS_FOLDER);
      const projectNote = posix.join(folder, `${name}.md`);
      if (tree.exists(projectNote) || planned.has(projectNote)) continue;
      const units = [
        ...tree.dirsIn(ws).map((d) => ({
          name: d,
          note: tree.exists(posix.join(ws, d, `${d}.md`))
            ? `${d}/${d}.md`
            : null,
        })),
        ...filesIn(tree, ws)
          .filter((f) => f.endsWith('.md'))
          .map((f) => ({ name: f.slice(0, -3), note: f })),
      ].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      const list = units.map((u) =>
        u.note
          ? `- [[${posix.join(ws, u.note).slice(0, -3)}|${u.name}]]`
          : `- ${u.name} (folder)`,
      );
      plan.actions.push({ op: 'write', to: projectNote });
      contents[projectNote] =
        `---\nstatus: in-progress\ndeadline:\ndone_when:\n---\n# ${name}\n\n## Workstreams\n\n${list.length ? list.join('\n') : 'None yet.'}\n`;
    }
  }

  const areasRoot = PARA_FOLDERS.areas;
  for (const raw of opts.areas ?? []) {
    const name = safeName(raw);
    if (!name) {
      plan.errors.push(
        `area name "${raw}" is empty once characters Obsidian forbids are removed`,
      );
      continue;
    }
    const to = posix.join(areasRoot, `${name}.md`);

    if (
      tree.exists(unmap(renames, to)) ||
      tree.exists(unmap(renames, posix.join(areasRoot, name))) ||
      planned.has(to)
    )
      continue;
    if (
      !tree.exists(areasRoot) &&
      !plan.actions.some((a) => a.op === 'create' && a.to === areasRoot) &&
      !renames.some((r) => r.to === areasRoot)
    ) {
      plan.actions.push({ op: 'create', to: areasRoot });
    }
    plan.actions.push({ op: 'write', to });
    contents[to] = `# ${name}\n`;
    planned.add(to);
  }
}

export function planInit(tree: VaultTree, opts: InitOptions = {}): FilingPlan {
  const plan = emptyFilingPlan();
  const top = tree
    .dirsIn('')
    .filter((n) => n !== ASKESIS_ROOT && n !== PLANS_ROOT);
  const candidates = new Map<ParaBucket, string[]>();
  const consider = (rel: string, name: string) => {
    const b = bucketOfAlias(name);
    if (b && !tree.exists(PARA_FOLDERS[b]))
      candidates.set(b, [...(candidates.get(b) ?? []), rel]);
  };
  for (const name of top) {
    if (CANONICAL.has(name)) continue;
    if (name.toLowerCase() === 'para')
      for (const child of tree.dirsIn(name))
        consider(posix.join(name, child), child);
    else consider(name, name);
  }
  const renames: { from: string; to: string }[] = [];
  for (const b of PARA_BUCKETS) {
    const found = candidates.get(b) ?? [];
    if (found.length > 1)
      plan.errors.push(
        `more than one folder could be ${PARA_FOLDERS[b]}: ${found.join(', ')}; rename one by hand`,
      );
    else if (found.length === 1)
      renames.push({ from: found[0], to: PARA_FOLDERS[b] });
  }
  for (const r of renames) plan.actions.push({ op: 'rename', ...r });
  for (const b of PARA_BUCKETS) {
    const folder = PARA_FOLDERS[b];
    if (!tree.exists(folder) && !renames.some((r) => r.to === folder))
      plan.actions.push({ op: 'create', to: folder });
  }

  const notes = tree.notePaths().map((p) => ({
    from: p,
    after: mapThrough(renames, p),
  }));
  const afterSet = new Set(notes.map((n) => n.after));
  const moving = notes.filter(
    (n) =>
      classify(n.after).bucket === null &&
      !n.after.startsWith(`${PLANS_ROOT}/`),
  );
  for (const n of moving) {
    const to = posix.join(OLD_NOTES, n.after);
    if (afterSet.has(to) || tree.exists(unmap(renames, to)))
      plan.collisions.push(to);
    else plan.actions.push({ op: 'move', from: n.after, to });
  }

  const movingSet = new Set(moving.map((n) => n.after));
  const stays: string[] = [];
  const walk = (rel: string): boolean => {
    let onlyNotes = true;
    for (const e of tree.entries(unmap(renames, rel))) {
      const child = posix.join(rel, e.name);
      if (e.name === '.DS_Store' || renames.some((r) => r.from === child))
        continue;
      if (e.isDirectory() && !isHidden(e.name))
        onlyNotes = walk(child) && onlyNotes;
      else if (!movingSet.has(child)) {
        stays.push(child);
        onlyNotes = false;
      }
    }
    return onlyNotes;
  };
  for (const name of tree
    .dirsIn('')
    .filter(
      (n) => n !== ASKESIS_ROOT && n !== PLANS_ROOT && !CANONICAL.has(n),
    )) {
    if (renames.some((r) => r.from === name)) continue;
    if (walk(name)) plan.actions.push({ op: 'remove_empty', from: name });
  }
  for (const e of tree.entries('')) {
    if (e.isFile() && !isHidden(e.name) && !e.name.endsWith('.md'))
      stays.push(e.name);
  }
  if (stays.length)
    plan.warnings.push(`left in place (not notes): ${stays.join(', ')}`);
  planPlanningLayout(tree, plan, renames, opts);
  return plan;
}
