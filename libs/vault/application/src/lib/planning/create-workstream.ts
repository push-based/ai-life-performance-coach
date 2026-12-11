import { posix } from '@ai-coach/util-path';
import {
  noteResolver,
  PARA_FOLDERS,
  planning,
  type VaultNote,
  VaultTree,
  WORKSTREAM_MAIN_NOTE,
  WORKSTREAM_STATUSES,
  WORKSTREAMS_FOLDER,
} from '@ai-coach/vault-domain';
import {
  addToSection,
  bodyStartOf,
  type EditPlan,
  emptyEditPlan,
  FRONTMATTER,
  hunk,
  read,
} from '../shared/note-edits.js';
import { wikilinkTo } from './task-line-editor.js';

export interface CreateWorkstreamInput {
  project: string;
  name: string;
  folder?: boolean;
  status?: string;
  description?: string;
  area?: string;
}

export function createWorkstream(
  tree: VaultTree,
  notes: VaultNote[],
  input: CreateWorkstreamInput,
): EditPlan & { note: string } {
  const out = { ...emptyEditPlan(), note: '' };
  const p = planning(tree, notes);
  const pr = p.projects.find((x) => !x.archived && x.name === input.project);
  if (!pr) {
    out.errors.push(
      `no active project "${input.project}" under ${PARA_FOLDERS.projects}/`,
    );
    return out;
  }
  if (!pr.note) {
    out.errors.push(
      `${pr.folder} has no project note ${pr.folder}/${pr.name}.md to list the workstream in`,
    );
    return out;
  }
  const name = (input.name ?? '').trim();
  if (!name || /[\\/:*?"<>|#^[\]]/.test(name)) {
    out.errors.push(
      `"${input.name}" is not a workstream name: no / \\ : * ? " < > | # ^ [ ]`,
    );
    return out;
  }
  if (pr.workstreams.some((w) => w.name.toLowerCase() === name.toLowerCase())) {
    out.errors.push(`${pr.name} already has a workstream ${name}`);
    return out;
  }
  const status = input.status ?? 'draft';
  if (!(WORKSTREAM_STATUSES as readonly string[]).includes(status))
    out.errors.push(
      `status "${status}" is not one of ${WORKSTREAM_STATUSES.join(', ')}`,
    );
  const area = input.area
    ? p.areas.find((a) => a.name === input.area)
    : undefined;
  if (input.area && !area)
    out.errors.push(`no area "${input.area}" under ${PARA_FOLDERS.areas}/`);
  if (out.errors.length) return out;

  const dir = posix.join(pr.folder, WORKSTREAMS_FOLDER);
  const path = input.folder
    ? posix.join(dir, name, WORKSTREAM_MAIN_NOTE)
    : posix.join(dir, `${name}.md`);
  out.note = path;
  const resolver = noteResolver(notes);
  const areaLink = area?.note ? wikilinkTo(resolver, path, area.note) : null;
  const fm = [
    `status: ${status}`,
    ...(areaLink ? [`area: ${JSON.stringify(areaLink)}`] : []),
  ];
  out.writes[path] =
    `---\n${fm.join('\n')}\n---\n# ${name}\n${input.description?.trim() ? `\n${input.description.trim()}\n` : ''}`;
  out.created.push(path);
  out.edits.push({
    note: path,
    fileLine: 1,
    before: '',
    after: out.writes[path].replace(/\n$/, ''),
  });

  const original = read(tree, pr.note);
  out.originals[pr.note] = original;
  const clash = notes.some((n) => posix.basename(n.path, '.md') === name);
  const link = input.folder
    ? `[[${posix.join(WORKSTREAMS_FOLDER, name, posix.basename(path, '.md'))}|${name}]]`
    : clash
      ? `[[${path.slice(0, -3)}|${name}]]`
      : `[[${name}]]`;
  const fmText = original.match(FRONTMATTER)?.[0] ?? '';
  let body = original.slice(fmText.length);
  body = body.replace(/^## Workstreams\n\nNone yet\.\n/m, '## Workstreams\n\n');
  const content = fmText + addToSection(body, 'Workstreams', [`- ${link}`]);
  out.writes[pr.note] = content;
  const prNote = notes.find((n) => n.path === pr.note);
  out.edits.push(
    ...hunk(
      pr.note,
      original,
      content,
      prNote ? bodyStartOf(original, prNote) : 0,
    ),
  );
  return out;
}
