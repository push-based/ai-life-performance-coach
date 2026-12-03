import { posix } from '@ai-coach/util-path';
import type {
  SessionRecord,
  VaultNote,
  VaultTree,
} from '@ai-coach/vault-domain';
import {
  MAX_ASSERTIONS,
  MAX_PASSAGES,
  checkPassages,
  conceptListLines,
  conceptOf,
  fold,
  fromNoteLine,
  passageLines,
  passagesLines,
  type Passage,
  type PassageCheck,
} from '../concept/index.js';
import { isConceptNote, setFrontmatterLines } from '../climb/index.js';
import {
  current,
  emptyClimbPlan,
  put,
  refreshClimbs,
  type ClimbWritePlan,
} from './shared.js';

export interface ExtendConceptInput {
  note: string;
  passages?: Passage[];
  from_notes?: string[];
  core_assertions?: string[];
}

export interface ExtendConceptPlan extends ClimbWritePlan {
  path: string | null;
  passages: PassageCheck[];
}

function addToSection(
  content: string,
  heading: string,
  add: string[],
  before: string[],
): string {
  const nl = content.includes('\r\n') ? '\r\n' : '\n';
  const lines = content.split(/\r?\n/);
  const isHeading = (l: string, h: string) => l.trimEnd() === `## ${h}`;
  const at = lines.findIndex((l) => isHeading(l, heading));
  if (at < 0) {
    const next = lines.findIndex((l) => before.some((h) => isHeading(l, h)));
    const block = [`## ${heading}`, '', ...add, ''];
    if (next >= 0)
      return [...lines.slice(0, next), ...block, ...lines.slice(next)].join(nl);
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    return [...lines, '', ...block].join(nl);
  }
  let end = lines.findIndex((l, i) => i > at && /^#{1,2} /.test(l));
  if (end < 0) end = lines.length;
  let last = end;
  while (last > at + 1 && lines[last - 1] === '') last--;
  return [
    ...lines.slice(0, last),
    ...add,
    ...(end < lines.length ? [''] : []),
    ...lines.slice(end),
  ].join(nl);
}

export function extendConcept(
  tree: VaultTree,
  notes: VaultNote[],
  sessions: SessionRecord[],
  input: ExtendConceptInput,
): ExtendConceptPlan {
  const plan: ExtendConceptPlan = {
    ...emptyClimbPlan(),
    path: null,
    passages: [],
  };
  const ref = String(input.note ?? '').trim();
  const note =
    notes.find((n) => n.path === ref || n.path === `${ref}.md`) ??
    notes
      .filter(isConceptNote)
      .find((n) => n.title === ref || posix.basename(n.path, '.md') === ref);
  if (!note) {
    plan.errors.push(`no note ${ref}`);
    return plan;
  }
  const c = conceptOf(note);
  if (!c || !isConceptNote(note)) {
    plan.errors.push(`${note.path} is not a concept note`);
    return plan;
  }
  plan.path = note.path;
  const fields = c.fields;
  const passages = Array.isArray(input.passages) ? input.passages : [];
  const fromNotes = (
    Array.isArray(input.from_notes) ? input.from_notes : []
  ).map(String);
  const assertions = (
    Array.isArray(input.core_assertions) ? input.core_assertions : []
  ).map((a) => String(a).trim());
  if (!passages.length && !fromNotes.length && !assertions.length) {
    plan.errors.push(
      'nothing to add: give passages, from_notes or core_assertions',
    );
    return plan;
  }

  plan.passages = checkPassages(notes, passages);
  const have = new Set(fields.passages.map((p) => fold(p.quote)));
  plan.passages.forEach((p, i) => {
    if (!p.found) plan.errors.push(`passages[${i}]: ${p.problem}`);
    if (have.has(fold(p.quote)))
      plan.errors.push(
        `passages[${i}]: ${note.path} already quotes this passage`,
      );
    have.add(fold(p.quote));
  });
  if (fields.passages.length + passages.length > MAX_PASSAGES)
    plan.errors.push(
      `a concept note quotes at most ${MAX_PASSAGES} passages; it has ${fields.passages.length} and ${passages.length} would be added`,
    );

  const byPath = new Map(notes.map((n) => [n.path, n]));
  for (const n of fromNotes) {
    const r = byPath.get(n);
    if (!r) plan.errors.push(`from_notes: no note ${n}`);
    else if (r.raw)
      plan.errors.push(
        `from_notes: ${n} is a raw resource; name your own reading notes`,
      );
    else if (fields.fromNotes.includes(n))
      plan.errors.push(`from_notes: ${note.path} already names ${n}`);
  }
  const known = new Set(fields.coreAssertions.map(fold));
  for (const a of assertions) {
    if (!a) plan.errors.push('core_assertions: an assertion is empty');
    else if (known.has(fold(a)))
      plan.errors.push(
        `core_assertions: "${a}" is already an assertion of ${note.path}`,
      );
    known.add(fold(a));
  }
  if (fields.coreAssertions.length + assertions.length > MAX_ASSERTIONS)
    plan.errors.push(
      `a concept note has at most ${MAX_ASSERTIONS} core assertions; it has ${fields.coreAssertions.length} and ${assertions.length} would be added`,
    );
  if (plan.errors.length) return plan;

  const judged = note.coachId
    ? sessions.filter((s) => s.items.some((i) => i.coach_id === note.coachId))
        .length
    : 0;
  if (assertions.length && judged)
    plan.warnings.push(
      `${note.path} has ${judged} session${judged > 1 ? 's' : ''} judged against its ${fields.coreAssertions.length} assertion${fields.coreAssertions.length > 1 ? 's' : ''}; the next review checks all ${fields.coreAssertions.length + assertions.length}`,
    );

  const added = plan.passages.map(({ found: _f, problem: _p, ...p }) => p);
  let content = current(tree, plan, note.path);
  if (added.length)
    content = setFrontmatterLines(
      content,
      'source_passages',
      passagesLines([...fields.passages, ...added]),
    );
  if (fromNotes.length)
    content = setFrontmatterLines(
      content,
      'from_notes',
      conceptListLines('from_notes', [...fields.fromNotes, ...fromNotes]),
    );
  if (assertions.length)
    content = setFrontmatterLines(
      content,
      'core_assertions',
      conceptListLines('core_assertions', [
        ...fields.coreAssertions,
        ...assertions,
      ]),
    );
  if (added.length)
    content = addToSection(
      content,
      'Source passages',
      added.flatMap((p) => ['', ...passageLines(p, byPath)]),
      ['From my reading notes', 'My elaborations'],
    );
  if (fromNotes.length)
    content = addToSection(
      content,
      'From my reading notes',
      fromNotes.map((n) => fromNoteLine(n, byPath)),
      ['My elaborations'],
    );
  put(tree, plan, note.path, content);
  refreshClimbs(tree, notes, sessions, plan, [note.path]);
  return plan;
}
