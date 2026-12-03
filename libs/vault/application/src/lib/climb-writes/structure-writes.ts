import { posix } from '@ai-coach/util-path';
import {
  yamlString,
  type SessionRecord,
  type VaultNote,
  type VaultTree,
} from '@ai-coach/vault-domain';
import { safeName } from '../filing/index.js';
import { fold } from '../concept/index.js';
import {
  STRUCTURE_TYPE,
  bookOf,
  conceptBooks,
  groupsOf,
  isConceptNote,
  setFrontmatterLines,
  structureErrors,
  structureOf,
  topicOf,
  type StructureGroup,
} from '../climb/index.js';
import {
  STRUCTURES_FOLDER,
  current,
  emptyClimbPlan,
  put,
  refreshClimbs,
  type ClimbWritePlan,
} from './shared.js';

export interface StructureInput {
  book?: string;
  topic?: string;
  groups: { name: string; concepts: string[] }[];
  builds_on?: { from: string; to: string }[];
}

export interface StructurePlan extends ClimbWritePlan {
  path: string | null;
}

const allBooks = (notes: VaultNote[]) =>
  new Set(notes.filter(isConceptNote).flatMap((c) => conceptBooks(c, notes)));

export function writeStructure(
  tree: VaultTree,
  notes: VaultNote[],
  sessions: SessionRecord[],
  input: StructureInput,
  date: string,
): StructurePlan {
  const plan: StructurePlan = { ...emptyClimbPlan(), path: null };
  const bookIn = typeof input.book === 'string' ? input.book.trim() : '';
  const topicIn = typeof input.topic === 'string' ? input.topic.trim() : '';
  if (!bookIn === !topicIn) {
    plan.errors.push('give either book or topic, not both or neither');
    return plan;
  }
  const name = bookIn || topicIn;
  const isTopic = !!topicIn;
  const all = notes.filter(isConceptNote);
  const concepts = isTopic
    ? all
    : all.filter((c) => conceptBooks(c, notes).includes(name));
  if (!isTopic && !concepts.length) {
    plan.errors.push(
      `no concept note quotes a book named "${name}"; run create_concept first`,
    );
    return plan;
  }
  if (isTopic && allBooks(notes).has(name)) {
    plan.errors.push(
      `"${name}" is a book's title; give the topic another name`,
    );
    return plan;
  }
  const resolve = (ref: string) =>
    concepts.find((c) => c.path === ref || c.path === `${ref}.md`) ??
    concepts.find(
      (c) => c.title === ref || posix.basename(c.path, '.md') === ref,
    );

  const groups: StructureGroup[] = [];
  for (const g of Array.isArray(input.groups) ? input.groups : []) {
    const members: string[] = [];
    for (const ref of Array.isArray(g?.concepts) ? g.concepts : []) {
      const c = typeof ref === 'string' ? resolve(ref.trim()) : undefined;
      if (!c)
        plan.errors.push(
          `group "${g?.name}": ${String(ref)} is not a concept note${isTopic ? '' : ` of ${name}`}`,
        );
      else members.push(c.path);
    }
    groups.push({
      name: typeof g?.name === 'string' ? g.name.trim() : '',
      concepts: members,
    });
  }
  const buildsOn = (Array.isArray(input.builds_on) ? input.builds_on : []).map(
    (e) => ({
      from: String(e?.from ?? '').trim(),
      to: String(e?.to ?? '').trim(),
    }),
  );
  plan.errors.push(
    ...structureErrors(
      groups,
      buildsOn,
      isTopic ? null : concepts.map((c) => c.path),
    ),
  );

  const path = posix.join(
    STRUCTURES_FOLDER,
    `${safeName(name) ?? (isTopic ? 'Topic' : 'Book')}.md`,
  );
  plan.path = path;
  const existing = notes.find((n) => n.path === path);
  const was = existing ? structureOf(existing) : null;
  if (existing && !(isTopic ? was?.topic === name : was?.book === name))
    plan.errors.push(
      `${path} exists and is not the structure note of ${isTopic ? 'topic' : 'book'} ${name}${was?.book ? `; it is book ${was.book}'s` : was?.topic ? `; it is topic ${was.topic}'s` : ''}`,
    );
  else if (!existing && tree.exists(path))
    plan.errors.push(`${path} exists and is not a note`);
  if (isTopic) {
    const members = new Set(groups.flatMap((g) => g.concepts));
    for (const other of notes.map(structureOf)) {
      if (!other?.topic || other.topic === name) continue;
      for (const c of other.groups.flatMap((g) => g.concepts))
        if (members.has(c))
          plan.errors.push(
            `${c} is already in topic ${other.topic}; a concept is in at most one topic`,
          );
    }
  }
  if (plan.errors.length) return plan;

  const canonical = (n: string) =>
    groups.find((g) => g.name.toLowerCase() === n.toLowerCase())!.name;
  const edges = buildsOn.map((e) => ({
    from: canonical(e.from),
    to: canonical(e.to),
  }));
  const placedConcepts = all.filter((c) =>
    groups.some((g) => g.concepts.includes(c.path)),
  );
  const books = new Set(
    isTopic ? placedConcepts.flatMap((c) => conceptBooks(c, notes)) : [name],
  );
  const headings = new Set(
    notes
      .filter((n) => n.raw && books.has(bookOf(n, notes) ?? ''))
      .flatMap((n) =>
        [...n.body.matchAll(/^#{1,6}\s+(.+?)\s*$/gm)].map((m) => fold(m[1])),
      )
      .filter((h) => !/^page \d+$/.test(h)),
  );
  for (const g of groups)
    if (headings.has(fold(g.name)))
      plan.warnings.push(
        `group "${g.name}" is a heading of ${isTopic ? 'a book it quotes' : 'the book'} word for word; a name in your own words builds the frame better`,
      );
  for (const g of groups)
    if (!edges.some((e) => e.to === g.name) && edges.length)
      plan.warnings.push(`nothing builds on "${g.name}"`);

  const title = (p: string) => all.find((c) => c.path === p)!.title;
  const content = [
    '---',
    `type: ${yamlString(STRUCTURE_TYPE)}`,
    isTopic ? `topic: ${yamlString(name)}` : `book: ${yamlString(name)}`,
    `date: ${yamlString(date)}`,
    'groups:',
    ...groups.flatMap((g) => [
      `  - name: ${yamlString(g.name)}`,
      '    concepts:',
      ...g.concepts.map((c) => `      - ${yamlString(c)}`),
    ]),
    ...(edges.length
      ? [
          'builds_on:',
          ...edges.flatMap((e) => [
            `  - from: ${yamlString(e.from)}`,
            `    to: ${yamlString(e.to)}`,
          ]),
        ]
      : ['builds_on: []']),
    '---',
    '',
    `# Structure: ${name}`,
    '',
    'Written by the coach from the groups and layers you gave. Edits here are not read back; the record is the frontmatter.',
    ...groups.flatMap((g) => [
      '',
      `## ${g.name}`,
      '',
      ...g.concepts.map((c) => `- [[${c.replace(/\.md$/, '')}|${title(c)}]]`),
    ]),
    ...(edges.length
      ? ['', '## Builds on', '', ...edges.map((e) => `- ${e.from} → ${e.to}`)]
      : []),
    '',
  ].join('\n');
  put(tree, plan, path, content, !existing);

  const setGroup = (c: string, group: string | null) => {
    const note = all.find((n) => n.path === c)!;
    const cbooks = conceptBooks(note, notes);
    const byKey: Record<string, string> = { ...groupsOf(note, cbooks[0]) };
    if (group === null) delete byKey[name];
    else byKey[name] = group;
    const ordered = [
      ...(topicOf(note) && byKey[topicOf(note)!] ? [topicOf(note)!] : []),
      ...cbooks.filter((b) => byKey[b]),
      ...Object.keys(byKey).filter(
        (k) => !cbooks.includes(k) && k !== topicOf(note),
      ),
    ];
    const keys = [
      ...new Set(
        isTopic && group !== null
          ? [name, ...ordered.filter((k) => k !== name)]
          : ordered,
      ),
    ];
    let next = setFrontmatterLines(
      current(tree, plan, c),
      'groups',
      keys.length
        ? [
            'groups:',
            ...keys.map((k) => `  ${yamlString(k)}: ${yamlString(byKey[k])}`),
          ]
        : null,
    );
    next = setFrontmatterLines(next, 'group', null);
    if (isTopic)
      next = setFrontmatterLines(
        next,
        'topic',
        group === null ? null : [`topic: ${yamlString(name)}`],
      );
    if (next !== current(tree, plan, c)) put(tree, plan, c, next);
  };
  for (const g of groups) for (const c of g.concepts) setGroup(c, g.name);
  const dropped = (was?.groups.flatMap((g) => g.concepts) ?? []).filter(
    (c) =>
      !placedConcepts.some((p) => p.path === c) &&
      all.some((n) => n.path === c),
  );
  for (const c of dropped) setGroup(c, null);
  refreshClimbs(tree, notes, sessions, plan, [
    ...(isTopic ? placedConcepts : concepts).map((c) => c.path),
    ...dropped,
  ]);
  return plan;
}

export interface TopicListing {
  topic: string;
  path: string;
  concepts: string[];
  books: string[];
}

export function listTopics(notes: VaultNote[]): TopicListing[] {
  const out: TopicListing[] = [];
  for (const s of notes.map(structureOf)) {
    if (!s?.topic) continue;
    const concepts = s.groups.flatMap((g) => g.concepts);
    const books = [
      ...new Set(
        concepts.flatMap((c) => {
          const n = notes.find((x) => x.path === c);
          return n ? conceptBooks(n, notes) : [];
        }),
      ),
    ].sort((a, b) => a.localeCompare(b));
    out.push({ topic: s.topic, path: s.path, concepts, books });
  }
  return out.sort((a, b) => a.topic.localeCompare(b.topic));
}
