import { posix } from '@askesis/util-path';
import {
  chapterProgress,
  CLIMB_STEPS,
  climbOf,
  conceptOf,
  COURSE_STATUSES,
  COURSE_TYPE,
  courseMetaOf,
  COURSES_RAW_FOLDER,
  type CourseStatus,
  expressionSourcesOf,
  histories,
  historyOf,
  isCourseStatus,
  isPresentationNote,
  noteResolver,
  presentationSourcesOf,
  type SessionRecord,
  slidesOfPresentation,
  type VaultNote,
  VaultTree,
  yamlString,
} from '@askesis/vault-domain';
import { safeName } from '../shared/names.js';
import { hunk, read } from '../shared/note-edits.js';
import type {
  CourseFilter,
  LearningConceptRef,
  LearningCourseSummary,
  LearningExpressionRef,
  LearningLessonView,
  LearningSkillRef,
  UpsertCourseInput,
  UpsertCoursePlan,
} from './learning-types.js';

export function isValidCourseFolder(folder: string): boolean {
  if (
    !folder ||
    folder.startsWith('/') ||
    folder.startsWith('..') ||
    folder.split('/').includes('..')
  ) {
    return false;
  }
  const segments = folder.split('/');
  if (segments.some((s) => !s || s === '.' || s.startsWith('.'))) {
    return false;
  }
  return (
    folder === COURSES_RAW_FOLDER || folder.startsWith(`${COURSES_RAW_FOLDER}/`)
  );
}

export function isCourseIndex(note: VaultNote): boolean {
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

export function isLessonDone(note: VaultNote): boolean {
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

export function lessonOrderOf(note: VaultNote): number | null {
  const raw = note.frontmatter.order;
  if (typeof raw === 'number' && Number.isInteger(raw) && raw > 0) return raw;
  if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
    const n = Number(raw.trim());
    return n > 0 ? n : null;
  }
  const m = posix.basename(note.path, '.md').match(/^(\d+)[-_ ]/);
  return m ? Number(m[1]) : null;
}

export function buildConceptRef(
  note: VaultNote,
  notes: VaultNote[],
  sessions: SessionRecord[],
  historyMap: ReturnType<typeof histories>,
): LearningConceptRef {
  const c = climbOf(note, notes, sessions);
  const completedSteps = CLIMB_STEPS.filter((s) => c.steps[s] !== null).length;
  const h = historyOf(historyMap, note.coachId);
  return {
    path: note.path,
    title: note.title,
    mastery: h.mastery,
    completedSteps,
    climbPercent: Math.round((completedSteps / CLIMB_STEPS.length) * 100),
    nextStep: c.next,
  };
}

export interface CourseIndexData {
  courseIndexes: VaultNote[];
  lessonsByCourse: Map<string, VaultNote[]>;
  courseByLesson: Map<string, string>;
  conceptsByCourse: Map<string, VaultNote[]>;
  expressionsByCourse: Map<string, VaultNote[]>;
  expressionsByConcept: Map<string, VaultNote[]>;
  skillsByCourse: Map<string, string[]>;
}

export function resolveNoteRef(
  ref: string,
  fromPath: string,
  byPath: Map<string, VaultNote>,
  resolver: ReturnType<typeof noteResolver>,
): VaultNote | null {
  const trimmed = ref.trim();
  if (!trimmed) return null;
  const direct = byPath.get(trimmed);
  if (direct) return direct;
  const stripped = trimmed
    .replace(/^\[\[|\]\]$/g, '')
    .split('|')[0]
    .trim();
  const byStripped = byPath.get(stripped) ?? byPath.get(`${stripped}.md`);
  if (byStripped) return byStripped;
  const resolved = resolver.resolve(fromPath, {
    target: stripped,
    kind: 'wikilink',
  });
  return resolved ? (byPath.get(resolved) ?? null) : null;
}

export function collectCourseIndexData(notes: VaultNote[]): CourseIndexData {
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const resolver = noteResolver(notes);
  const courseIndexes = notes
    .filter(isCourseIndex)
    .sort((a, b) => a.path.localeCompare(b.path));
  const courseByLength = [...courseIndexes].sort(
    (a, b) => b.path.length - a.path.length,
  );
  const courseIndexIds = new Set(courseIndexes.map((c) => c.path));

  const lessonsByCourse = new Map<string, VaultNote[]>();
  const courseByLesson = new Map<string, string>();
  for (const c of courseIndexes) lessonsByCourse.set(c.path, []);

  for (const note of notes) {
    if (
      courseIndexIds.has(note.path) ||
      note.concept ||
      note.expression ||
      note.slide ||
      note.areaProfile ||
      note.skill ||
      note.readingItem ||
      note.rawRole === 'index' ||
      note.rawRole === 'chapter'
    ) {
      continue;
    }
    const parent = courseByLength.find((c) => {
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

  for (const list of lessonsByCourse.values()) {
    list.sort((a, b) => {
      const oa = lessonOrderOf(a);
      const ob = lessonOrderOf(b);
      if (oa !== null && ob !== null && oa !== ob) return oa - ob;
      if (oa !== null && ob === null) return -1;
      if (oa === null && ob !== null) return 1;
      return a.path.localeCompare(b.path);
    });
  }

  const conceptSets = new Map<string, Set<string>>();
  const addConcept = (coursePath: string, conceptPath: string) => {
    let set = conceptSets.get(coursePath);
    if (!set) {
      set = new Set();
      conceptSets.set(coursePath, set);
    }
    set.add(conceptPath);
  };

  for (const note of notes) {
    if (!note.concept) continue;
    const refs: string[] = [];
    for (const link of note.links) {
      const resolved = resolver.resolve(note.path, link);
      if (resolved) refs.push(resolved);
    }
    const fromNotes = note.frontmatter.from_notes;
    if (Array.isArray(fromNotes)) {
      for (const item of fromNotes) {
        if (typeof item === 'string') {
          const target = resolveNoteRef(item, note.path, byPath, resolver);
          if (target) refs.push(target.path);
        }
      }
    }
    for (const passage of conceptOf(note)?.fields.passages ?? []) {
      const target = resolveNoteRef(passage.note, note.path, byPath, resolver);
      if (target) refs.push(target.path);
    }
    for (const ref of refs) {
      const coursePath = courseIndexIds.has(ref)
        ? ref
        : courseByLesson.get(ref);
      if (coursePath) addConcept(coursePath, note.path);
    }
  }

  const conceptsByCourse = new Map<string, VaultNote[]>();
  for (const c of courseIndexes) {
    const paths = [...(conceptSets.get(c.path) ?? [])].sort();
    conceptsByCourse.set(
      c.path,
      paths.map((p) => byPath.get(p)!).filter(Boolean),
    );
  }

  const exprByCourseSets = new Map<string, Set<string>>();
  const exprByConceptSets = new Map<string, Set<string>>();
  const addMapSet = (map: Map<string, Set<string>>, k: string, v: string) => {
    let set = map.get(k);
    if (!set) {
      set = new Set();
      map.set(k, set);
    }
    set.add(v);
  };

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

    for (const cPath of sources.sourceConcepts) {
      addMapSet(exprByConceptSets, cPath, note.path);
      for (const [coursePath, cSet] of conceptSets) {
        if (cSet.has(cPath)) addMapSet(exprByCourseSets, coursePath, note.path);
      }
    }
    for (const rPath of sources.sourceRawNotes) {
      const coursePath = courseIndexIds.has(rPath)
        ? rPath
        : courseByLesson.get(rPath);
      if (coursePath) addMapSet(exprByCourseSets, coursePath, note.path);
    }
  }

  const expressionsByCourse = new Map<string, VaultNote[]>();
  for (const c of courseIndexes) {
    const paths = [...(exprByCourseSets.get(c.path) ?? [])].sort();
    expressionsByCourse.set(
      c.path,
      paths.map((p) => byPath.get(p)!).filter(Boolean),
    );
  }

  const expressionsByConcept = new Map<string, VaultNote[]>();
  for (const [cPath, set] of exprByConceptSets) {
    expressionsByConcept.set(
      cPath,
      [...set]
        .sort()
        .map((p) => byPath.get(p)!)
        .filter(Boolean),
    );
  }

  const skillsByCourse = new Map<string, string[]>();
  for (const c of courseIndexes) {
    const meta = courseMetaOf(c);
    const linked = new Set<string>();
    for (const ref of meta?.fields.skills ?? []) {
      const target = resolveNoteRef(ref, c.path, byPath, resolver);
      if (target?.skill) linked.add(target.path);
    }
    for (const link of c.links) {
      const resolved = resolver.resolve(c.path, link);
      if (resolved && byPath.get(resolved)?.skill) linked.add(resolved);
    }
    skillsByCourse.set(c.path, [...linked].sort());
  }

  return {
    courseIndexes,
    lessonsByCourse,
    courseByLesson,
    conceptsByCourse,
    expressionsByCourse,
    expressionsByConcept,
    skillsByCourse,
  };
}

export function listCourses(
  notes: VaultNote[],
  sessions: SessionRecord[],
  filter: CourseFilter = {},
  skillRefsByPath?: Map<string, LearningSkillRef>,
): LearningCourseSummary[] {
  const data = collectCourseIndexData(notes);
  const historyMap = histories(sessions);
  const byPath = new Map(notes.map((n) => [n.path, n]));

  const out: LearningCourseSummary[] = [];
  for (const course of data.courseIndexes) {
    const meta = courseMetaOf(course)?.fields;
    const status: CourseStatus = meta?.status ?? 'planned';
    const platform = meta?.platform ?? null;
    const skillPaths = data.skillsByCourse.get(course.path) ?? [];

    if (filter.status && status !== filter.status) continue;
    if (
      filter.platform &&
      (platform ?? '').toLowerCase() !== filter.platform.trim().toLowerCase()
    ) {
      continue;
    }
    if (filter.skill) {
      const needle = filter.skill.trim().toLowerCase();
      const matchesSkill = skillPaths.some((sp) => {
        const sNote = byPath.get(sp);
        return (
          sp.toLowerCase() === needle ||
          (sNote?.title.toLowerCase() ?? '') === needle
        );
      });
      if (!matchesSkill) continue;
    }

    const lessons = (data.lessonsByCourse.get(course.path) ?? []).map(
      (l): LearningLessonView => ({
        path: l.path,
        title: l.title,
        status:
          typeof l.frontmatter.status === 'string'
            ? l.frontmatter.status
            : null,
        completed: isLessonDone(l),
        order: lessonOrderOf(l),
      }),
    );
    const lessonsComplete = lessons.filter((l) => l.completed).length;

    const concepts = (data.conceptsByCourse.get(course.path) ?? []).map((c) =>
      buildConceptRef(c, notes, sessions, historyMap),
    );
    const expressions = (data.expressionsByCourse.get(course.path) ?? []).map(
      (e): LearningExpressionRef => ({
        path: e.path,
        title: e.title,
        kind: e.expressionKind,
        status: e.expressionStatus ?? 'draft',
      }),
    );

    const linkedSkills: LearningSkillRef[] = skillPaths
      .map((sp) => {
        const prebuilt = skillRefsByPath?.get(sp);
        if (prebuilt) return prebuilt;
        const sNote = byPath.get(sp);
        if (!sNote) return null;
        return {
          path: sNote.path,
          title: sNote.title,
          track:
            typeof sNote.frontmatter.track === 'string' &&
            sNote.frontmatter.track.trim()
              ? sNote.frontmatter.track.trim()
              : 'General',
          mastery: 0,
          level: 'unstarted',
          targetLevel: 'proficient',
        } satisfies LearningSkillRef;
      })
      .filter((x): x is LearningSkillRef => x !== null);

    out.push({
      path: course.path,
      title: course.title,
      status,
      platform,
      url: meta?.url ?? null,
      targetPeriod: meta?.targetPeriod ?? null,
      estimatedHours: meta?.estimatedHours ?? null,
      lessonCount: lessons.length,
      lessonsComplete,
      lessons,
      linkedSkills,
      concepts,
      expressions,
    });
  }
  return out;
}

export function renderCourseIndex(
  input: {
    title: string;
    status: CourseStatus;
    platform?: string | null;
    url?: string | null;
    target_period?: string | null;
    estimated_hours?: number | null;
    skills: string[];
    body?: string;
    lessonLinks?: { path: string; title: string }[];
  },
  date: string,
): string {
  const lines = [
    '---',
    `title: ${yamlString(input.title.trim())}`,
    `type: ${yamlString(COURSE_TYPE)}`,
    'raw_role: "course-index"',
    `status: ${yamlString(input.status)}`,
  ];
  if (input.platform?.trim()) {
    lines.push(`platform: ${yamlString(input.platform.trim())}`);
  }
  if (input.url?.trim()) {
    lines.push(`url: ${yamlString(input.url.trim())}`);
  }
  if (input.target_period?.trim()) {
    lines.push(`target_period: ${yamlString(input.target_period.trim())}`);
  }
  if (input.estimated_hours !== undefined && input.estimated_hours !== null) {
    lines.push(`estimated_hours: ${input.estimated_hours}`);
  }
  if (input.skills.length) {
    lines.push('skills:');
    for (const s of input.skills) lines.push(`  - ${yamlString(s)}`);
  } else {
    lines.push('skills: []');
  }
  lines.push(
    `created: ${yamlString(date)}`,
    '---',
    '',
    `# ${input.title.trim()}`,
  );
  if (input.body?.trim()) lines.push('', input.body.trim());
  if (input.lessonLinks?.length) {
    lines.push('', '## Lessons', '');
    for (const lesson of input.lessonLinks) {
      lines.push(`- [[${lesson.path.replace(/\.md$/, '')}|${lesson.title}]]`);
    }
  }
  return `${lines.join('\n')}\n`;
}

export function planUpsertCourse(
  tree: VaultTree,
  notes: VaultNote[],
  input: UpsertCourseInput,
  date: string,
): UpsertCoursePlan {
  const errors: string[] = [];
  const warnings: string[] = [];
  const empty = (): UpsertCoursePlan => ({
    path: null,
    folder: null,
    errors,
    warnings,
    edits: [],
    originals: {},
    writes: {},
    created: [],
  });

  const title = safeName(input.title ?? '');
  if (!title) {
    errors.push('title must be a valid non-empty course title');
    return empty();
  }
  const status: CourseStatus = input.status ?? 'planned';
  if (!isCourseStatus(status)) {
    errors.push(`status must be one of ${COURSE_STATUSES.join(', ')}`);
  }
  if (
    input.estimated_hours !== undefined &&
    input.estimated_hours !== null &&
    (!Number.isFinite(input.estimated_hours) || input.estimated_hours < 0)
  ) {
    errors.push('estimated_hours must be a non-negative number');
  }

  const byPath = new Map(notes.map((n) => [n.path, n]));
  const resolver = noteResolver(notes);
  const resolvedSkills: string[] = [];
  for (const s of input.skills ?? []) {
    const target = resolveNoteRef(s, COURSES_RAW_FOLDER, byPath, resolver);
    if (!target || !target.skill) {
      errors.push(`skills: "${s}" is not an existing skill note`);
    } else if (!resolvedSkills.includes(target.path)) {
      resolvedSkills.push(target.path);
    }
  }

  const folder = input.folder?.trim()
    ? posix.normalize(input.folder.trim().replace(/\/+$/, ''))
    : posix.join(COURSES_RAW_FOLDER, title);
  if (!isValidCourseFolder(folder)) {
    errors.push(
      `folder "${folder}" must stay under ${COURSES_RAW_FOLDER} without hidden or parent segments`,
    );
  }
  if (errors.length) return empty();

  const path = posix.join(folder, 'index.md');
  const rendered = renderCourseIndex(
    {
      title,
      status,
      platform: input.platform,
      url: input.url,
      target_period: input.target_period,
      estimated_hours: input.estimated_hours,
      skills: resolvedSkills,
      body: input.body,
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
    folder,
    errors,
    warnings,
    edits,
    originals,
    writes,
    created,
  };
}
