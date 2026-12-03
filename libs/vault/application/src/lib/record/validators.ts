import { posix } from '@ai-coach/util-path';
import {
  ELABORATION_KINDS,
  PARA_FOLDERS,
  type Elaboration,
  type GenerateDetail,
  type TeachDetail,
  type VaultNote,
} from '@ai-coach/vault-domain';
import { conceptOf } from '../concept/index.js';
import {
  MIN_ATTEMPT_WORDS,
  MIN_DRAWN_GROUPS,
  drawnGroupsIn,
  sharesRun,
  structureLabels,
  structureOf,
  wordCount,
} from '../climb/index.js';
import type { SessionItemInput } from './types.js';

const CAUSAL =
  /\b(because|so that|otherwise|therefore|since|which means|that means|so|thus|hence|in order to|or else)\b/i;
const iso = (s: unknown) =>
  typeof s === 'string' && !Number.isNaN(Date.parse(s));
export const strings = (xs: unknown) =>
  Array.isArray(xs) && xs.every((x) => typeof x === 'string');

function noteText(note: VaultNote): string {
  const c = conceptOf(note);
  return [
    note.body,
    ...(c?.fields.coreAssertions ?? []),
    ...(c?.fields.passages.map((p) => p.quote) ?? []),
  ].join('\n');
}

function resolveNote(notes: VaultNote[], ref: string): VaultNote | undefined {
  const r = ref
    .replace(/^\[\[|\]\]$/g, '')
    .split('|')[0]
    .split('#')[0]
    .trim();
  return (
    notes.find((n) => n.path === r || n.path === `${r}.md`) ??
    notes.find((n) => posix.basename(n.path, '.md') === r || n.title === r)
  );
}

const wikilink = (path: string) =>
  `[[${path.replace(/\.md$/, '')}|${posix.basename(path, '.md')}]]`;

export function renderElaborations(
  date: string,
  answers: Elaboration[],
): string {
  const label = { why: 'Why', connect: 'Connect', apply: 'Apply' } as const;
  const lines = [`### ${date}`, ''];
  for (const a of answers) {
    const refs = [...a.links.map(wikilink), ...(a.named ? [a.named] : [])];
    lines.push(
      `- **${label[a.kind]}:** ${a.answer.trim().replace(/\s*\n\s*/g, ' ')}${refs.length ? ` (${refs.join(', ')})` : ''}`,
    );
  }
  return lines.join('\n');
}

export function appendElaborations(content: string, block: string): string {
  const nl = content.includes('\r\n') ? '\r\n' : '\n';
  const lines = content.split(/\r?\n/);
  const at = lines.findIndex((l) => /^## My elaborations\s*$/.test(l));
  const blockLines = block.split('\n');
  if (at < 0) {
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    return [...lines, '', '## My elaborations', '', ...blockLines, ''].join(nl);
  }
  let end = lines.findIndex((l, i) => i > at && /^#{1,2} /.test(l));
  if (end < 0) end = lines.length;
  let last = end;
  while (last > at + 1 && lines[last - 1] === '') last--;
  const out = [
    ...lines.slice(0, last),
    '',
    ...blockLines,
    ...(end < lines.length ? [''] : []),
    ...lines.slice(end),
  ];
  if (end === lines.length) out.push('');
  return out.join(nl);
}

export function checkGenerate(
  at: string,
  it: SessionItemInput,
  note: VaultNote,
  errors: string[],
  warnings: string[],
): GenerateDetail | null {
  const g = it.generate;
  if (!g) {
    errors.push(
      `${at}: a Generate item needs generate: attempted_at, revealed_at and marks`,
    );
    return null;
  }
  if (!iso(g.attempted_at) || !iso(g.revealed_at)) {
    errors.push(`${at}: attempted_at and revealed_at must be ISO timestamps`);
    return null;
  }
  if (!(Date.parse(g.attempted_at) < Date.parse(g.revealed_at)))
    warnings.push(
      `${at}: the answer was revealed before the attempt was saved, so this attempt is recorded but does not count for Generate`,
    );
  const idk = g.idk === true;
  const structure = structureOf(note);
  if (!idk && structure && drawnGroupsIn(it.answer ?? '') < MIN_DRAWN_GROUPS)
    errors.push(
      `${at}: a drawing is an attempt with at least ${MIN_DRAWN_GROUPS} named groups that each hold a concept, or /idk (idk: true)`,
    );
  if (!idk && !structure && wordCount(it.answer ?? '') < MIN_ATTEMPT_WORDS)
    errors.push(
      `${at}: an attempt is at least ${MIN_ATTEMPT_WORDS} words, or /idk (idk: true)`,
    );
  if (!Array.isArray(g.marks)) {
    errors.push(`${at}: marks must be a list`);
    return null;
  }
  const assertions = structure
    ? structureLabels(structure)
    : (conceptOf(note)?.fields.coreAssertions ?? null);
  const seen = new Set<string>();
  for (const [n, m] of g.marks.entries()) {
    if (!['got it', 'wrong', 'missed'].includes(m?.mark))
      errors.push(`${at}: marks[${n}].mark must be got it, wrong or missed`);
    if (typeof m?.assertion !== 'string' || !m.assertion.trim()) {
      errors.push(`${at}: marks[${n}] names no assertion`);
      continue;
    }
    if (assertions && !assertions.includes(m.assertion))
      errors.push(
        `${at}: marks[${n}] "${m.assertion}" is not ${structure ? 'a group or edge' : 'a core assertion'} of ${note.path}`,
      );
    if (seen.has(m.assertion))
      errors.push(`${at}: "${m.assertion}" is marked twice`);
    seen.add(m.assertion);
    if (m.mark === 'wrong' && !m.correction?.trim())
      errors.push(
        `${at}: "${m.assertion}" is marked wrong and needs a correction in the learner's own words`,
      );
  }
  if (assertions)
    for (const a of assertions)
      if (!seen.has(a))
        errors.push(
          `${at}: ${structure ? '' : 'core assertion '}"${a}" is not marked; mark each one got it, wrong or missed`,
        );
  if (!assertions && !g.marks.length)
    errors.push(
      `${at}: mark at least one point of the chapter got it, wrong or missed`,
    );
  return {
    attempted_at: g.attempted_at,
    revealed_at: g.revealed_at,
    idk,
    marks: g.marks.map((m) => ({
      assertion: m.assertion,
      mark: m.mark,
      ...(m.correction?.trim() ? { correction: m.correction.trim() } : {}),
    })),
  };
}

export function checkElaborate(
  at: string,
  it: SessionItemInput,
  note: VaultNote,
  notes: VaultNote[],
  errors: string[],
): Elaboration[] | null {
  const answers = it.elaborate?.answers;
  if (!Array.isArray(answers)) {
    errors.push(`${at}: an Elaborate item needs elaborate.answers`);
    return null;
  }
  const kinds = answers.map((a) => a?.kind);
  for (const k of ELABORATION_KINDS)
    if (kinds.filter((x) => x === k).length !== 1)
      errors.push(`${at}: answer each of why, connect and apply exactly once`);
  const text = noteText(note);
  const out: Elaboration[] = [];
  for (const [n, a] of answers.entries()) {
    const where = `${at}: answers[${n}] (${a?.kind})`;
    if (!(ELABORATION_KINDS as readonly string[]).includes(a?.kind)) {
      errors.push(`${where}: kind must be why, connect or apply`);
      continue;
    }
    if (typeof a.question !== 'string' || !a.question.trim())
      errors.push(`${where}: question is empty`);
    else if (sharesRun(a.question, text))
      errors.push(
        `${where}: the question repeats the note's words and so gives the answer away`,
      );
    if (typeof a.answer !== 'string' || !a.answer.trim()) {
      errors.push(`${where}: answer is empty`);
      continue;
    }
    if (sharesRun(a.answer, text))
      errors.push(
        `${where}: the answer copies the note or its source; put it in your own words`,
      );
    const links: string[] = [];
    for (const l of a.links ?? []) {
      const target = typeof l === 'string' ? resolveNote(notes, l) : undefined;
      if (!target) {
        errors.push(`${where}: no note ${String(l)}`);
        continue;
      }
      if (target.path === note.path) {
        errors.push(
          `${where}: a link to the concept note itself connects it to nothing`,
        );
        continue;
      }
      if (!links.includes(target.path)) links.push(target.path);
    }
    const named =
      typeof a.named === 'string' && a.named.trim()
        ? a.named.trim()
        : undefined;
    if (a.kind === 'why' && !CAUSAL.test(a.answer))
      errors.push(
        `${where}: a why answer gives a reason, with because, so that, otherwise or the like, and what follows from it`,
      );
    if (a.kind === 'connect' && !links.length && !named)
      errors.push(
        `${where}: link another note in the vault or name a thing from your own work`,
      );
    if (
      a.kind === 'apply' &&
      !named &&
      !links.some((p) => p.startsWith(`${PARA_FOLDERS.projects}/`))
    )
      errors.push(
        `${where}: name a concrete place (a project, file, team or decision) or link a 1.Projects note`,
      );
    out.push({
      kind: a.kind,
      question: a.question.trim(),
      answer: a.answer.trim(),
      links,
      ...(named ? { named } : {}),
    });
  }
  return out;
}

export function checkTeach(
  at: string,
  it: SessionItemInput,
  note: VaultNote,
  errors: string[],
): TeachDetail | null {
  const t = it.teach;
  if (!t || !Array.isArray(t.turns)) {
    errors.push(
      `${at}: a Teach item needs teach.turns, misconception and misconception_corrected`,
    );
    return null;
  }
  const assertions = conceptOf(note)?.fields.coreAssertions ?? [];
  if (
    t.turns.some(
      (x) =>
        (x?.role !== 'learner' && x?.role !== 'student') ||
        typeof x.text !== 'string',
    )
  ) {
    errors.push(`${at}: every turn has role learner or student and a text`);
    return null;
  }
  const learner = t.turns
    .filter((x) => x.role === 'learner')
    .map((x) => x.text)
    .join('\n');
  if (!learner.trim()) errors.push(`${at}: the learner gave no lesson`);
  const m = t.misconception;
  if (
    !m ||
    !Number.isInteger(m.assertion) ||
    m.assertion < 0 ||
    m.assertion >= assertions.length
  )
    errors.push(
      `${at}: misconception.assertion must be the index of one of the note's ${assertions.length} core assertions`,
    );
  if (!m || typeof m.text !== 'string' || !m.text.trim())
    errors.push(`${at}: misconception.text is empty`);
  const text = noteText(note);
  for (const [n, s] of t.turns.entries()) {
    if (s.role !== 'student') continue;
    if (
      sharesRun(s.text, text) &&
      !sharesRun(s.text, `${learner}\n${m?.text ?? ''}`)
    )
      errors.push(
        `${at}: turns[${n}]: the student repeats the note's words the learner never said; the student only knows the title and its one misconception`,
      );
  }
  const unresolved = strings(t.unresolved_terms)
    ? (t.unresolved_terms as string[])
    : [];
  if (it.verdict === 'pass') {
    if (t.misconception_corrected !== true)
      errors.push(
        `${at}: a pass needs the student's misconception corrected explicitly; silence is not a correction`,
      );
    if (unresolved.length)
      errors.push(
        `${at}: a pass leaves no undefined term, and ${unresolved.join(', ')} ${unresolved.length > 1 ? 'are' : 'is'} still undefined`,
      );
  }
  return {
    turns: t.turns.map((x) => ({ role: x.role, text: x.text })),
    misconception: { assertion: m?.assertion ?? -1, text: m?.text ?? '' },
    misconception_corrected: t.misconception_corrected === true,
    unresolved_terms: unresolved,
  };
}
