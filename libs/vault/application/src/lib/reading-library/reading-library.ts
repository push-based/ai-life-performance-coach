import { posix } from '@askesis/util-path';
import {
  CLIMB_STEPS,
  climbOf,
  conceptOf,
  expressionSourcesOf,
  histories,
  historyOf,
  isPresentationNote,
  isReadingFormat,
  isReadingItemStatus,
  isReadingTrack,
  noteResolver,
  presentationSourcesOf,
  READING_FORMATS,
  READING_ITEM_STATUSES,
  READING_TRACKS,
  type ReadingItemInput,
  readingItemOf,
  readingItemPath,
  readingProgressPercent,
  renderReadingItem,
  type SessionRecord,
  slidesOfPresentation,
  type VaultNote,
  VaultTree,
} from '@askesis/vault-domain';
import { resolveNoteRef } from '../learning/courses.js';
import { listSkills } from '../learning/skills.js';
import { safeName } from '../shared/names.js';
import { hunk, read } from '../shared/note-edits.js';
import { type Digest, versionOf } from '../shared/writes.js';
import type {
  ReadingConceptRef,
  ReadingExpressionRef,
  ReadingItemFilter,
  ReadingItemSummary,
  ReadingNoteRef,
  ReadingSkillRef,
  UpsertReadingPlan,
} from './reading-library-types.js';

function extractTakeaways(body: string): string {
  const lines = body.replace(/\r\n?/g, '\n').split('\n');
  let start = 0;
  while (start < lines.length && lines[start].trim() === '') start += 1;
  if (start < lines.length && /^#\s+/.test(lines[start])) start += 1;
  return lines.slice(start).join('\n').trim();
}

function relatedRawPaths(rawNote: VaultNote, notes: VaultNote[]): Set<string> {
  const set = new Set<string>([rawNote.path]);
  if (rawNote.rawRole === 'index' || rawNote.rawRole === 'course-index') {
    const dir = posix.dirname(rawNote.path);
    if (dir && dir !== '.') {
      for (const n of notes) {
        if (
          n.path !== rawNote.path &&
          (posix.dirname(n.path) === dir || n.path.startsWith(`${dir}/`))
        ) {
          set.add(n.path);
        }
      }
    }
  }
  return set;
}

function collectDerivedConcepts(
  rawPaths: Set<string>,
  readingPath: string,
  notes: VaultNote[],
  byPath: Map<string, VaultNote>,
  resolver: ReturnType<typeof noteResolver>,
): VaultNote[] {
  const out: VaultNote[] = [];
  for (const note of notes) {
    if (!note.concept) continue;
    let matches = false;
    const fromNotes = note.frontmatter.from_notes;
    if (Array.isArray(fromNotes)) {
      for (const item of fromNotes) {
        if (typeof item === 'string') {
          const target = resolveNoteRef(item, note.path, byPath, resolver);
          if (
            target &&
            (rawPaths.has(target.path) || target.path === readingPath)
          ) {
            matches = true;
            break;
          }
        }
      }
    }
    if (!matches) {
      for (const passage of conceptOf(note)?.fields.passages ?? []) {
        const target = resolveNoteRef(
          passage.note,
          note.path,
          byPath,
          resolver,
        );
        if (
          target &&
          (rawPaths.has(target.path) || target.path === readingPath)
        ) {
          matches = true;
          break;
        }
      }
    }
    if (!matches) {
      for (const link of note.links) {
        const resolved = resolver.resolve(note.path, link);
        if (resolved && (rawPaths.has(resolved) || resolved === readingPath)) {
          matches = true;
          break;
        }
      }
    }
    if (matches) out.push(note);
  }
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

function collectDerivedExpressions(
  rawPaths: Set<string>,
  conceptPaths: Set<string>,
  readingPath: string,
  notes: VaultNote[],
  resolver: ReturnType<typeof noteResolver>,
): VaultNote[] {
  const out: VaultNote[] = [];
  for (const note of notes) {
    if (!note.expression) continue;
    const sources = isPresentationNote(note)
      ? presentationSourcesOf(
          note,
          slidesOfPresentation(note, notes, resolver),
          notes,
          resolver,
        )
      : expressionSourcesOf(note, notes, resolver);
    const hits =
      sources.sourceRawNotes.some(
        (p) => rawPaths.has(p) || p === readingPath,
      ) || sources.sourceConcepts.some((p) => conceptPaths.has(p));
    if (hits) out.push(note);
  }
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

export function listReading(
  notes: VaultNote[],
  sessions: SessionRecord[],
  filter: ReadingItemFilter = {},
  opts?: { tree?: VaultTree; digest?: Digest },
): ReadingItemSummary[] {
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const resolver = noteResolver(notes);
  const historyMap = histories(sessions);
  const skills = listSkills(notes, sessions);
  const skillByPath = new Map(skills.map((s) => [s.path, s]));

  const readingNotes = notes
    .filter((n) => n.readingItem)
    .sort((a, b) => a.path.localeCompare(b.path));

  const out: ReadingItemSummary[] = [];

  for (const note of readingNotes) {
    const parsed = readingItemOf(note)?.fields;
    if (!parsed) continue;

    if (filter.track && parsed.track !== filter.track) continue;
    if (filter.format && parsed.format !== filter.format) continue;
    if (filter.status && parsed.status !== filter.status) continue;
    if (
      filter.year !== undefined &&
      parsed.finishedYear !== filter.year &&
      parsed.targetYear !== filter.year
    ) {
      continue;
    }
    if (filter.category) {
      const needle = filter.category.trim().toLowerCase();
      if (!parsed.categories.some((c) => c.toLowerCase() === needle)) {
        continue;
      }
    }
    if (
      filter.distill_candidate !== undefined &&
      parsed.distillCandidate !== filter.distill_candidate
    ) {
      continue;
    }

    const rawTarget = parsed.rawSource
      ? resolveNoteRef(parsed.rawSource, note.path, byPath, resolver)
      : null;
    const rawSource: ReadingNoteRef | null = rawTarget
      ? { path: rawTarget.path, title: rawTarget.title }
      : null;

    const rawPaths = rawTarget
      ? relatedRawPaths(rawTarget, notes)
      : new Set<string>();
    const derivedConcepts = collectDerivedConcepts(
      rawPaths,
      note.path,
      notes,
      byPath,
      resolver,
    );
    const conceptPathSet = new Set(derivedConcepts.map((c) => c.path));
    const derivedExpressions = collectDerivedExpressions(
      rawPaths,
      conceptPathSet,
      note.path,
      notes,
      resolver,
    );

    const concepts: ReadingConceptRef[] = derivedConcepts.map((c) => {
      const climb = climbOf(c, notes, sessions);
      const completedSteps = CLIMB_STEPS.filter(
        (s) => climb.steps[s] !== null,
      ).length;
      const h = historyOf(historyMap, c.coachId);
      return {
        path: c.path,
        title: c.title,
        completedSteps,
        mastery: h.mastery,
      };
    });

    const expressions: ReadingExpressionRef[] = derivedExpressions.map((e) => ({
      path: e.path,
      title: e.title,
      kind: e.expressionKind,
      status: e.expressionStatus ?? 'draft',
    }));

    const linkedSkills: ReadingSkillRef[] = [];
    const seenSkills = new Set<string>();
    for (const ref of parsed.skills) {
      const target = resolveNoteRef(ref, note.path, byPath, resolver);
      if (!target || !target.skill || seenSkills.has(target.path)) continue;
      seenSkills.add(target.path);
      const summary = skillByPath.get(target.path);
      linkedSkills.push({
        path: target.path,
        title: target.title,
        track: summary?.track ?? 'General',
        mastery: summary?.mastery ?? 0,
      });
    }

    const linkedAreas: ReadingNoteRef[] = [];
    const seenAreas = new Set<string>();
    for (const ref of parsed.areas) {
      const target = resolveNoteRef(ref, note.path, byPath, resolver);
      if (!target || seenAreas.has(target.path)) continue;
      seenAreas.add(target.path);
      linkedAreas.push({ path: target.path, title: target.title });
    }

    const linkedGoals: ReadingNoteRef[] = [];
    const seenGoals = new Set<string>();
    for (const ref of parsed.goals) {
      const target = resolveNoteRef(ref, note.path, byPath, resolver);
      if (!target || seenGoals.has(target.path)) continue;
      seenGoals.add(target.path);
      linkedGoals.push({ path: target.path, title: target.title });
    }

    const version =
      opts?.tree && opts.digest && opts.tree.exists(note.path)
        ? versionOf(opts.tree.text(note.path), opts.digest)
        : '';

    out.push({
      path: note.path,
      version,
      title: note.title,
      author: parsed.author,
      track: parsed.track,
      format: parsed.format,
      status: parsed.status,
      categories: parsed.categories,
      targetYear: parsed.targetYear,
      finishedYear: parsed.finishedYear,
      rating: parsed.rating,
      currentPage: parsed.currentPage,
      totalPages: parsed.totalPages,
      progressPercent: readingProgressPercent(
        parsed.currentPage,
        parsed.totalPages,
      ),
      url: parsed.url,
      estimatedMinutes: parsed.estimatedMinutes,
      distillCandidate: parsed.distillCandidate,
      rawSource,
      linkedSkills,
      linkedAreas,
      linkedGoals,
      concepts,
      expressions,
      takeaways: extractTakeaways(note.body),
      inGraph: false,
    });
  }

  return out;
}

export function planUpsertReading(
  tree: VaultTree,
  notes: VaultNote[],
  input: ReadingItemInput,
  date: string,
): UpsertReadingPlan {
  const errors: string[] = [];
  const warnings: string[] = [];
  const empty = (): UpsertReadingPlan => ({
    path: null,
    errors,
    warnings,
    edits: [],
    originals: {},
    writes: {},
    created: [],
  });

  const title = safeName(input.title ?? '');
  if (!title) {
    errors.push('title must be a valid non-empty reading item title');
    return empty();
  }
  if (input.track !== undefined && !isReadingTrack(input.track)) {
    errors.push(`track must be one of ${READING_TRACKS.join(', ')}`);
  }
  if (input.format !== undefined && !isReadingFormat(input.format)) {
    errors.push(`format must be one of ${READING_FORMATS.join(', ')}`);
  }
  if (input.status !== undefined && !isReadingItemStatus(input.status)) {
    errors.push(`status must be one of ${READING_ITEM_STATUSES.join(', ')}`);
  }
  if (
    input.target_year !== undefined &&
    input.target_year !== null &&
    (!Number.isInteger(input.target_year) ||
      input.target_year < 1900 ||
      input.target_year > 2100)
  ) {
    errors.push('target_year must be an integer between 1900 and 2100');
  }
  if (
    input.finished_year !== undefined &&
    input.finished_year !== null &&
    (!Number.isInteger(input.finished_year) ||
      input.finished_year < 1900 ||
      input.finished_year > 2100)
  ) {
    errors.push('finished_year must be an integer between 1900 and 2100');
  }
  if (
    input.rating !== undefined &&
    input.rating !== null &&
    (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5)
  ) {
    errors.push('rating must be an integer between 1 and 5');
  }
  if (
    input.current_page !== undefined &&
    input.current_page !== null &&
    (!Number.isInteger(input.current_page) || input.current_page < 0)
  ) {
    errors.push('current_page must be a non-negative integer');
  }
  if (
    input.total_pages !== undefined &&
    input.total_pages !== null &&
    (!Number.isInteger(input.total_pages) || input.total_pages < 1)
  ) {
    errors.push('total_pages must be a positive integer');
  }
  if (
    input.current_page !== undefined &&
    input.current_page !== null &&
    input.total_pages !== undefined &&
    input.total_pages !== null &&
    input.current_page > input.total_pages
  ) {
    errors.push('current_page cannot exceed total_pages');
  }
  if (
    input.estimated_minutes !== undefined &&
    input.estimated_minutes !== null &&
    (!Number.isInteger(input.estimated_minutes) || input.estimated_minutes < 1)
  ) {
    errors.push('estimated_minutes must be a positive integer');
  }

  const path = readingItemPath(title);
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const resolver = noteResolver(notes);

  let resolvedRawSource: string | null | undefined = input.raw_source;
  if (input.raw_source?.trim()) {
    const target = resolveNoteRef(input.raw_source, path, byPath, resolver);
    if (!target) {
      warnings.push(
        `raw_source: "${input.raw_source}" did not match an existing vault note`,
      );
      resolvedRawSource = input.raw_source.trim();
    } else {
      resolvedRawSource = target.path;
    }
  }

  const resolvedSkills: string[] = [];
  for (const s of input.skills ?? []) {
    const target = resolveNoteRef(s, path, byPath, resolver);
    if (!target || !target.skill) {
      errors.push(`skills: "${s}" is not an existing skill note`);
    } else if (!resolvedSkills.includes(target.path)) {
      resolvedSkills.push(target.path);
    }
  }

  const resolvedAreas: string[] = [];
  for (const a of input.areas ?? []) {
    const target = resolveNoteRef(a, path, byPath, resolver);
    const value = target ? target.path : a.trim();
    if (!target) {
      warnings.push(`areas: "${a}" did not match an existing vault note`);
    }
    if (value && !resolvedAreas.includes(value)) {
      resolvedAreas.push(value);
    }
  }

  const resolvedGoals: string[] = [];
  for (const g of input.goals ?? []) {
    const target = resolveNoteRef(g, path, byPath, resolver);
    const value = target ? target.path : g.trim();
    if (value && !resolvedGoals.includes(value)) {
      resolvedGoals.push(value);
    }
  }

  if (errors.length) return empty();

  const rendered = renderReadingItem(
    {
      ...input,
      title,
      raw_source: resolvedRawSource,
      skills: resolvedSkills,
      areas: resolvedAreas,
      goals: resolvedGoals,
    },
    date,
  );

  const originals: Record<string, string> = {};
  const writes: Record<string, string> = {};
  const created: string[] = [];

  if (tree.exists(path)) {
    const before = read(tree, path);
    originals[path] = before;
    if (before !== rendered) writes[path] = rendered;
  } else {
    writes[path] = rendered;
    created.push(path);
  }

  const edits = Object.entries(writes).flatMap(([p, after]) =>
    hunk(p, originals[p] ?? '', after, 0),
  );

  return {
    path,
    errors,
    warnings,
    edits,
    originals,
    writes,
    created,
  };
}
