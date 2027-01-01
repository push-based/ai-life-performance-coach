import { posix } from '@askesis/util-path';
import {
  bookProgress,
  buildVaultGraph,
  chapterProgress,
  type ChapterState,
  citations,
  ASKESIS_ROOT,
  type ExpressionKind,
  expressionOf,
  type ExpressionSources,
  expressionSourcesOf,
  type ExpressionStatus,
  isPlanPath,
  isPlanTemplatePath,
  isPresentationNote,
  isProjectNotePath,
  isWorkstreamPath,
  type Mastery,
  noteResolver,
  type PageMark,
  type ParaBucket,
  parseHabits,
  parseTasks,
  parseWorkstreamStatus,
  periodAt,
  type PlanLevel,
  planOf,
  planPathIn,
  planPathOf,
  presentationSourcesOf,
  RAW_TEXT,
  type RawRole,
  type ReadingStage,
  slideOf,
  slidesOfPresentation,
  slideSourcesOf,
  type SlideStatus,
  sourceOf,
  type VaultNote,
  workstreamMainNotePath,
  type WorkstreamStatus,
} from '@askesis/vault-domain';
import type { NoteStore } from '../ports/note-store.js';
import type { Vault } from './types.js';

export const GRAPH_FILE = posix.join(ASKESIS_ROOT, 'graph.json');

export interface VaultViewGraph {
  generatedAt: string;
  vaultName: string;
  nodes: {
    id: string;
    title: string;

    label: string;
    bucket: ParaBucket | null;
    container: string | null;
    project: boolean;
    workstream: boolean;
    workstreamStatus: WorkstreamStatus | null;
    habitCount: number;
    plan: boolean;
    planLevel: PlanLevel | null;
    raw: boolean;
    rawRole: RawRole | null;

    concept: boolean;

    expression: boolean;
    expressionKind: ExpressionKind | null;
    expressionStatus: ExpressionStatus | null;
    expressionUrl: string | null;
    repoPath: string | null;
    publishedOn: string | null;
    sourceConcepts: string[] | null;
    sourceRawNotes: string[] | null;
    directSourceRawNotes: string[] | null;
    expressionsFrom: string[] | null;

    slide: boolean;
    presentation: string | null;
    slideOrder: number | null;
    slidePhase: string | null;
    slideStatus: SlideStatus | null;
    hasPersonalNote: boolean;
    slideCount: number | null;
    slidesPrompted: number | null;
    slidesReady: number | null;

    book: string | null;
    course: string | null;

    chapterCount: number | null;
    lessonCount: number | null;

    stage: ReadingStage | null;

    readOn: string | null;
    chaptersComplete: number | null;
    lessonsComplete: number | null;

    notesFrom: string[] | null;
    conceptsFrom: string[] | null;

    distill: {
      state: ChapterState;
      summary: boolean;
      pages: {
        page: number;
        mark: PageMark;
        summary: boolean;
        empty: boolean;
      }[];
    } | null;
    mastery: Mastery;
    nextReview: string | null;
  }[];
  edges: {
    source: string;
    target: string;
    kind: 'wikilink' | 'markdown' | 'scheduled';
  }[];
  unresolved: number;
}

const LABEL_MAX = 28;
const clip = (s: string) =>
  s.length > LABEL_MAX ? `${s.slice(0, LABEL_MAX - 1).trimEnd()}…` : s;

export function shortLabel(
  note: Pick<VaultNote, 'title' | 'rawRole' | 'frontmatter'>,
): string {
  if (note.rawRole !== 'chapter') return clip(note.title);
  const title = note.title.replace(/\s*\(\d+ of \d+\)$/, '');
  const m = title.match(/^chapter\s+(\d+)\s*[:.\-–—]\s*(.*)$/i);
  const name = (m ? m[2] : title).split(/\s*[:—–]\s*/)[0];
  const section =
    typeof note.frontmatter.section === 'string'
      ? note.frontmatter.section.match(/^(\d+) of (\d+)$/)
      : null;
  const suffix = section ? ` (${section[1]}/${section[2]})` : '';
  return clip(`${m ? `${m[1]}. ` : ''}${name}`) + suffix;
}

function isCourseIndexNote(note: VaultNote): boolean {
  if (
    note.expression ||
    note.slide ||
    note.areaProfile ||
    note.skill ||
    note.readingItem
  ) {
    return false;
  }
  if (note.rawRole === 'course-index') return true;
  if (
    note.raw &&
    note.rawKind?.toLowerCase() === 'courses' &&
    note.rawRole === null &&
    !note.concept
  ) {
    const parts = note.path.split('/');
    if (parts.length === 5) {
      const base = posix.basename(note.path, '.md').toLowerCase();
      const folder = parts[3].toLowerCase();
      return base === 'index' || base === 'text' || base === folder;
    }
  }
  return false;
}

function isLessonComplete(note: VaultNote): boolean {
  const status =
    typeof note.frontmatter.status === 'string'
      ? note.frontmatter.status.trim().toLowerCase()
      : '';
  if (
    status === 'done' ||
    status === 'finished' ||
    status === 'completed' ||
    note.frontmatter.completed === true ||
    note.frontmatter.watched === true
  ) {
    return true;
  }
  return chapterProgress(note).state === 'complete';
}

export async function writeViewGraph(
  vault: Pick<Vault, 'notesWithHistory' | 'root'>,
  store: NoteStore,
  now: Date,
): Promise<VaultViewGraph> {
  const { notes: allNotes } = await vault.notesWithHistory();
  const notes = allNotes.filter(
    (n) => !isPlanTemplatePath(n.path) && !n.readingItem,
  );
  const history = new Map(notes.map((n) => [n.path, n.history]));
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const g = buildVaultGraph(notes);
  const books = new Map(bookProgress(notes).map((b) => [b.index, b]));
  const chapters = new Map(
    [...books.values()].flatMap((b) =>
      b.chapters.map((c) => [c.path, c] as const),
    ),
  );
  const cited = citations(notes);

  const courseIndexes = notes
    .filter(isCourseIndexNote)
    .sort((a, b) => b.path.length - a.path.length);
  const courseIndexIds = new Set(courseIndexes.map((c) => c.path));
  const courseByLesson = new Map<string, string>();
  const lessonsByCourse = new Map<string, VaultNote[]>();
  for (const c of courseIndexes) lessonsByCourse.set(c.path, []);
  for (const note of notes) {
    if (
      courseIndexIds.has(note.path) ||
      note.concept ||
      note.expression ||
      note.slide ||
      note.areaProfile ||
      note.skill ||
      note.rawRole === 'index' ||
      note.rawRole === 'chapter'
    ) {
      continue;
    }
    const parent = courseIndexes.find((c) => {
      const dir = posix.dirname(c.path);
      return (
        dir !== '.' &&
        (posix.dirname(note.path) === dir || note.path.startsWith(`${dir}/`))
      );
    });
    if (parent) {
      courseByLesson.set(note.path, parent.path);
      lessonsByCourse.get(parent.path)!.push(note);
    }
  }

  const edges: VaultViewGraph['edges'] = [...g.edges];
  const seenEdges = new Set(
    edges.map((e) =>
      e.source < e.target
        ? `${e.source}\0${e.target}`
        : `${e.target}\0${e.source}`,
    ),
  );
  const addEdge = (
    source: string,
    target: string,
    kind: VaultViewGraph['edges'][number]['kind'],
  ) => {
    const key =
      source < target ? `${source}\0${target}` : `${target}\0${source}`;
    if (seenEdges.has(key)) return;
    seenEdges.add(key);
    edges.push({ source, target, kind });
  };
  for (const [lessonPath, coursePath] of courseByLesson) {
    addEdge(coursePath, lessonPath, 'wikilink');
  }
  const courseConcepts = new Map<string, Set<string>>();
  const courseNotes = new Map<string, Set<string>>();
  const lessonConcepts = new Map<string, Set<string>>();
  const addSet = (map: Map<string, Set<string>>, k: string, v: string) => {
    let set = map.get(k);
    if (!set) {
      set = new Set();
      map.set(k, set);
    }
    set.add(v);
  };
  for (const e of edges) {
    const a = byPath.get(e.source);
    const b = byPath.get(e.target);
    if (!a || !b) continue;
    const pairs: [VaultNote, VaultNote][] = [
      [a, b],
      [b, a],
    ];
    for (const [src, dst] of pairs) {
      const targetCourse = courseIndexIds.has(dst.path)
        ? dst.path
        : courseByLesson.get(dst.path);
      if (!targetCourse) continue;
      if (
        src.path === targetCourse ||
        courseByLesson.get(src.path) === targetCourse
      ) {
        continue;
      }
      if (src.concept) {
        addSet(courseConcepts, targetCourse, src.path);
        if (courseByLesson.has(dst.path)) {
          addSet(lessonConcepts, dst.path, src.path);
        }
      } else if (
        !src.raw &&
        !src.expression &&
        !src.slide &&
        !src.areaProfile &&
        !src.skill
      ) {
        addSet(courseNotes, targetCourse, src.path);
      }
    }
  }
  for (const note of notes) {
    const ref = planOf(note.path);
    if (ref?.level === 'day') {
      const weekPath = planPathOf(periodAt('week', ref.period));
      if (byPath.has(weekPath)) addEdge(weekPath, note.path, 'scheduled');
      continue;
    }
    if (isPlanPath(note.path)) continue;
    for (const task of parseTasks(note.path, note.body, null)) {
      if (!task.scheduled) continue;
      const dayPath = planPathIn(
        { level: 'day', period: task.scheduled },
        (p) => byPath.has(p),
      );
      if (!byPath.has(dayPath)) continue;
      addEdge(dayPath, note.path, 'scheduled');
    }
  }

  const resolver = noteResolver(notes);
  const slidesByPresentation = new Map<string, VaultNote[]>();
  const presentationBySlide = new Map<string, string>();
  const slideSources = new Map<string, ExpressionSources>();
  for (const note of notes) {
    if (!isPresentationNote(note)) continue;
    const slides = slidesOfPresentation(note, notes, resolver);
    slidesByPresentation.set(note.path, slides);
    for (const slide of slides) {
      presentationBySlide.set(slide.path, note.path);
      addEdge(note.path, slide.path, 'wikilink');
    }
  }
  for (const note of notes) {
    if (!note.slide) continue;
    slideSources.set(note.path, slideSourcesOf(note, notes, resolver));
    const parsed = slideOf(note);
    if (parsed) {
      for (const c of parsed.fields.fromConcepts) {
        if (c !== note.path && byPath.has(c)) addEdge(c, note.path, 'wikilink');
      }
      for (const r of parsed.fields.fromNotes) {
        if (r !== note.path && byPath.has(r)) addEdge(r, note.path, 'wikilink');
      }
    }
  }

  const expressionSources = new Map<string, ExpressionSources>();
  const expressionsFrom = new Map<string, Set<string>>();
  for (const note of notes) {
    if (!note.expression) continue;
    const sources = isPresentationNote(note)
      ? presentationSourcesOf(
          note,
          slidesByPresentation.get(note.path) ?? [],
          notes,
          resolver,
        )
      : expressionSourcesOf(note, notes, resolver);
    expressionSources.set(note.path, sources);
    const parsed = expressionOf(note);
    if (parsed) {
      for (const c of parsed.fields.fromConcepts) {
        if (c !== note.path && byPath.has(c)) addEdge(c, note.path, 'wikilink');
      }
      for (const r of parsed.fields.fromNotes) {
        if (r !== note.path && byPath.has(r)) addEdge(r, note.path, 'wikilink');
      }
    }
    for (const c of sources.sourceConcepts) {
      addSet(expressionsFrom, c, note.path);
    }
    for (const r of sources.sourceRawNotes) {
      addSet(expressionsFrom, r, note.path);
      const rawNote = byPath.get(r);
      const parentBook = rawNote ? sourceOf(rawNote) : null;
      if (parentBook && parentBook !== r && byPath.has(parentBook)) {
        addSet(expressionsFrom, parentBook, note.path);
      }
      const parentCourse = courseByLesson.get(r);
      if (parentCourse) {
        addSet(expressionsFrom, parentCourse, note.path);
      }
    }
  }
  const graph: VaultViewGraph = {
    generatedAt: now.toISOString(),
    vaultName: posix.basename(vault.root.split('\\').join('/')),
    nodes: g.nodes.map((n) => {
      const note = byPath.get(n.id)!;
      const isCourseIndex = courseIndexIds.has(n.id);
      const course = courseByLesson.get(n.id) ?? null;
      const isCourseNode = isCourseIndex || course !== null;
      const effectiveRawRole: RawRole | null = isCourseIndex
        ? 'course-index'
        : course
          ? 'lesson'
          : note.rawRole;
      const book =
        effectiveRawRole === 'chapter'
          ? posix.join(posix.dirname(posix.dirname(n.id)), RAW_TEXT)
          : null;
      const workstream =
        !isCourseNode &&
        !note.expression &&
        !note.slide &&
        !note.areaProfile &&
        !note.skill &&
        isWorkstreamPath(n.id);
      const mainWorkstream = workstream
        ? byPath.get(workstreamMainNotePath(n.id) ?? '')
        : undefined;
      const workstreamStatus = workstream
        ? (parseWorkstreamStatus(note.frontmatter.status) ??
          parseWorkstreamStatus(mainWorkstream?.frontmatter.status))
        : null;
      const courseLessons = isCourseIndex
        ? (lessonsByCourse.get(n.id) ?? [])
        : null;
      const lessonsComplete = courseLessons
        ? courseLessons.filter(isLessonComplete).length
        : null;
      const courseStage: ReadingStage | null = courseLessons
        ? (courseConcepts.get(n.id)?.size ?? 0) > 0 &&
          (lessonsComplete === courseLessons.length ||
            courseLessons.length === 0)
          ? 'concepts'
          : courseLessons.length > 0 && lessonsComplete === courseLessons.length
            ? 'distilled'
            : (lessonsComplete ?? 0) > 0 ||
                (courseConcepts.get(n.id)?.size ?? 0) > 0
              ? 'distilling'
              : (courseNotes.get(n.id)?.size ?? 0) > 0
                ? 'notes'
                : 'unread'
        : null;
      const presSlides = isPresentationNote(note)
        ? (slidesByPresentation.get(n.id) ?? [])
        : null;
      const nodeSources = note.expression
        ? expressionSources.get(n.id)
        : note.slide
          ? slideSources.get(n.id)
          : undefined;
      return {
        id: n.id,
        title: n.title,
        label: shortLabel(note),
        bucket: n.bucket,
        container: n.container,
        project:
          !isCourseNode &&
          !note.expression &&
          !note.slide &&
          !note.areaProfile &&
          !note.skill &&
          isProjectNotePath(n.id),
        workstream,
        workstreamStatus,
        habitCount: isPlanPath(n.id) ? 0 : parseHabits(note.body).habits.length,
        plan: isPlanPath(n.id),
        planLevel: planOf(n.id)?.level ?? null,
        raw:
          !note.expression &&
          !note.slide &&
          !note.areaProfile &&
          !note.skill &&
          (n.raw || isCourseNode),
        rawRole: effectiveRawRole,
        concept: note.concept,
        expression: note.expression,
        expressionKind: note.expressionKind,
        expressionStatus: note.expressionStatus,
        expressionUrl: note.expressionUrl,
        repoPath: note.repoPath,
        publishedOn: note.publishedOn,
        sourceConcepts: nodeSources ? nodeSources.sourceConcepts : null,
        sourceRawNotes: nodeSources ? nodeSources.sourceRawNotes : null,
        directSourceRawNotes: nodeSources
          ? nodeSources.directSourceRawNotes
          : null,
        expressionsFrom: expressionsFrom.has(n.id)
          ? [...expressionsFrom.get(n.id)!].sort()
          : null,
        slide: note.slide,
        presentation: presentationBySlide.get(n.id) ?? null,
        slideOrder: note.slideOrder,
        slidePhase: note.slidePhase,
        slideStatus: note.slideStatus,
        hasPersonalNote: note.hasPersonalNote,
        slideCount: presSlides ? presSlides.length : null,
        slidesPrompted: presSlides
          ? presSlides.filter(
              (s) => s.slideStatus === 'prompted' || s.slideStatus === 'ready',
            ).length
          : null,
        slidesReady: presSlides
          ? presSlides.filter((s) => s.slideStatus === 'ready').length
          : null,
        book: book && byPath.has(book) ? book : null,
        course,
        chapterCount:
          effectiveRawRole === 'index'
            ? notes.filter(
                (c) =>
                  c.rawRole === 'chapter' &&
                  posix.dirname(posix.dirname(c.path)) === posix.dirname(n.id),
              ).length
            : null,
        lessonCount: courseLessons ? courseLessons.length : null,
        stage: books.get(n.id)?.stage ?? courseStage,
        readOn: books.get(n.id)?.steps.readOn ?? null,
        chaptersComplete: books.get(n.id)?.steps.chaptersComplete ?? null,
        lessonsComplete,
        notesFrom: isCourseIndex
          ? [...(courseNotes.get(n.id) ?? [])].sort()
          : n.raw && effectiveRawRole !== 'chapter'
            ? (cited.get(n.id)?.notes ?? [])
            : null,
        conceptsFrom: isCourseIndex
          ? [...(courseConcepts.get(n.id) ?? [])].sort()
          : course
            ? [...(lessonConcepts.get(n.id) ?? [])].sort()
            : effectiveRawRole === 'chapter'
              ? (chapters.get(n.id)?.concepts ?? [])
              : n.raw
                ? (cited.get(n.id)?.concepts ?? [])
                : null,
        distill: ((c) =>
          c ? { state: c.state, summary: c.summary, pages: c.pages } : null)(
          chapters.get(n.id),
        ),
        mastery: history.get(n.id)!.mastery,
        nextReview: history.get(n.id)!.nextReview,
      };
    }),
    edges,
    unresolved: g.unresolved.length,
  };
  await store.replaceText(GRAPH_FILE, `${JSON.stringify(graph, null, 2)}\n`);
  return graph;
}
