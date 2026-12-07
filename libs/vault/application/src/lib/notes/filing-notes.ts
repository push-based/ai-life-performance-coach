import { posix } from '@ai-coach/util-path';
import {
  classify,
  noteResolver,
  PACKETS_FOLDER,
  PARA_FOLDERS,
  type VaultNote,
  VaultTree,
} from '@ai-coach/vault-domain';
import { safeName } from '../shared/names.js';
import {
  type ArchiveOptions,
  brokenByMove,
  CANONICAL,
  emptyFilingPlan,
  filesUnder,
  type FilingPlan,
  isHidden,
  type KeepSuggestion,
  RESOURCE_PACKETS,
} from './filing-types.js';

export function planCapture(
  tree: VaultTree,
  title: string,
  body: string,
  folder?: string,
): FilingPlan {
  const plan = emptyFilingPlan();
  const name = safeName(title);
  if (!name) {
    plan.errors.push(
      'title is empty once characters Obsidian forbids in file names are removed',
    );
    return plan;
  }
  let targetFolder: string = PARA_FOLDERS.inbox;
  if (folder?.trim()) {
    const normalized = posix
      .normalize(folder.trim().replace(/\\/g, '/'))
      .replace(/^\/+|\/+$/g, '');
    const parts = normalized.split('/');
    const at = classify(`${normalized}/x.md`);
    if (
      !CANONICAL.has(parts[0]) ||
      parts.some((p) => p === '..' || isHidden(p)) ||
      at.raw
    ) {
      plan.errors.push(
        `${folder} is not a folder under ${Object.values(PARA_FOLDERS).join(', ')} outside 0.Raw`,
      );
      return plan;
    }
    targetFolder = normalized;
  }
  const to = posix.join(targetFolder, `${name}.md`);
  if (!tree.exists(targetFolder))
    plan.actions.push({ op: 'create', to: targetFolder });
  if (tree.exists(to)) plan.collisions.push(to);
  else plan.actions.push({ op: 'write', to });
  plan.contents = { [to]: body.endsWith('\n') ? body : `${body}\n` };
  return plan;
}

export function planFileNote(
  tree: VaultTree,
  notes: VaultNote[],
  path: string,
  toFolder: string,
): FilingPlan {
  const plan = emptyFilingPlan();
  const note = notes.find((n) => n.path === path);
  if (!note) {
    plan.errors.push(`no note ${path}`);
    return plan;
  }
  const folder = posix
    .normalize(toFolder.replace(/\\/g, '/'))
    .replace(/^\/+|\/+$/g, '');
  const parts = folder.split('/');
  if (
    !CANONICAL.has(parts[0]) ||
    parts.some((p) => p === '..' || isHidden(p))
  ) {
    plan.errors.push(
      `${toFolder} is not a folder under ${Object.values(PARA_FOLDERS).join(', ')}`,
    );
    return plan;
  }
  const to = posix.join(folder, posix.basename(path));
  if (to === path) {
    plan.errors.push(`${path} is already in ${folder}`);
    return plan;
  }
  if (!tree.exists(folder)) plan.actions.push({ op: 'create', to: folder });
  if (tree.exists(to)) plan.collisions.push(to);
  else plan.actions.push({ op: 'move', from: path, to });
  const broken = brokenByMove(notes, path, to);
  if (broken.length)
    plan.warnings.push(
      `relative markdown links that will no longer resolve: ${broken.join('; ')}`,
    );
  return plan;
}

export function keepSuggestions(
  notes: VaultNote[],
  project: string,
): KeepSuggestion[] {
  const folder = posix.join(PARA_FOLDERS.projects, project);
  const inside = (p: string) => p.startsWith(`${folder}/`);
  const packet = (p: string) =>
    p.startsWith(`${posix.join(folder, PACKETS_FOLDER)}/`);
  const resolver = noteResolver(notes);
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const linkedFrom = new Map<string, Set<string>>();
  for (const n of notes) {
    if (inside(n.path)) continue;
    for (const l of n.links) {
      const t = resolver.resolve(n.path, l);
      if (t && inside(t))
        linkedFrom.set(t, (linkedFrom.get(t) ?? new Set()).add(n.path));
    }
  }
  const out: KeepSuggestion[] = [];
  for (const n of notes.filter((x) => inside(x.path) && !packet(x.path))) {
    const reasons: string[] = [];
    if (n.concept) reasons.push('a concept note');
    if (n.coachId) reasons.push('has sparring history');
    if (
      n.links.some((l) => {
        const t = resolver.resolve(n.path, l);
        return !!t && !!byPath.get(t)?.raw;
      })
    )
      reasons.push('cites raw material');
    const outside = linkedFrom.get(n.path)?.size ?? 0;
    if (outside)
      reasons.push(
        `linked from ${outside} note${outside === 1 ? '' : 's'} outside the project`,
      );
    if (reasons.length)
      out.push({
        path: n.path,
        to: n.concept
          ? posix.join(PARA_FOLDERS.resources, 'Concepts')
          : posix.join(PARA_FOLDERS.resources, project),
        reasons,
      });
  }
  return out;
}

export function planArchiveProject(
  tree: VaultTree,
  project: string,
  notes: VaultNote[] = [],
  opts: ArchiveOptions = {},
): FilingPlan {
  const plan = emptyFilingPlan();
  if (
    !project ||
    project.includes('/') ||
    project.includes('\\') ||
    isHidden(project) ||
    project === '..'
  ) {
    plan.errors.push(`${project} is not a project folder name`);
    return plan;
  }
  const from = posix.join(PARA_FOLDERS.projects, project);
  if (!tree.isDir(from)) {
    plan.errors.push(`no project folder ${from}`);
    return plan;
  }
  const to = posix.join(PARA_FOLDERS.archive, project);
  const packetsFrom = posix.join(from, PACKETS_FOLDER);
  const packetsTo = posix.join(RESOURCE_PACKETS, project);
  const hasPackets = tree.exists(packetsFrom) && tree.isDir(packetsFrom);
  if (hasPackets) {
    if (!tree.exists(RESOURCE_PACKETS))
      plan.actions.push({ op: 'create', to: RESOURCE_PACKETS });
    if (tree.exists(packetsTo)) plan.collisions.push(packetsTo);
    else plan.actions.push({ op: 'move', from: packetsFrom, to: packetsTo });
  }
  const suggestions = keepSuggestions(notes, project);
  plan.suggestions = suggestions;
  const suggested = new Map(suggestions.map((s) => [s.path, s.to]));
  const keep = [
    ...(opts.keepSuggested
      ? suggestions.map((s) => ({ note: s.path, to: s.to }))
      : []),
    ...(opts.keep ?? []),
  ];
  const seen = new Set<string>(),
    created = new Set<string>(),
    targets = new Set<string>(),
    kept = new Set<string>();
  for (const k of keep) {
    if (seen.has(k.note)) continue;
    seen.add(k.note);
    if (
      !k.note.startsWith(`${from}/`) ||
      !notes.some((n) => n.path === k.note)
    ) {
      plan.errors.push(`keep: ${k.note} is not a note in ${from}`);
      continue;
    }
    if (hasPackets && k.note.startsWith(`${packetsFrom}/`)) {
      plan.warnings.push(
        `keep: ${k.note} moves with the Intermediate Packets to ${packetsTo}`,
      );
      continue;
    }
    const dest = posix
      .normalize(
        (
          k.to ??
          suggested.get(k.note) ??
          posix.join(PARA_FOLDERS.resources, project)
        ).replace(/\\/g, '/'),
      )
      .replace(/^\/+|\/+$/g, '');
    const at = classify(`${dest}/x.md`);
    if (
      dest.split('/').some((p) => p === '..' || isHidden(p)) ||
      at.bucket !== 'resources' ||
      at.raw
    ) {
      plan.errors.push(
        `keep: ${dest} is not a folder under 3.Resources outside 0.Raw`,
      );
      continue;
    }
    const target = posix.join(dest, posix.basename(k.note));
    if (!tree.exists(dest) && !created.has(dest)) {
      plan.actions.push({ op: 'create', to: dest });
      created.add(dest);
    }
    if (tree.exists(target) || targets.has(target))
      plan.collisions.push(target);
    else {
      plan.actions.push({ op: 'move', from: k.note, to: target });
      targets.add(target);
      kept.add(k.note);
    }
    const broken = brokenByMove(notes, k.note, target);
    if (broken.length)
      plan.warnings.push(
        `relative markdown links that will no longer resolve: ${broken.join('; ')}`,
      );
  }

  const leaves = (f: string) =>
    kept.has(posix.join(from, f)) ||
    (hasPackets && posix.join(from, f).startsWith(`${packetsFrom}/`));
  if ((kept.size || hasPackets) && filesUnder(tree, from).every(leaves)) {
    plan.actions.push({ op: 'remove_empty', from });
    return plan;
  }
  if (!tree.exists(PARA_FOLDERS.archive))
    plan.actions.push({ op: 'create', to: PARA_FOLDERS.archive });
  if (tree.exists(to)) plan.collisions.push(to);
  else plan.actions.push({ op: 'move', from, to });
  return plan;
}
