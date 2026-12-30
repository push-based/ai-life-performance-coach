import { posix } from '@askesis/util-path';
import {
  courseMetaOf,
  deriveSkillMastery,
  histories,
  isSkillLevel,
  isSkillStatus,
  LEARNING_SKILLS_FOLDER,
  noteResolver,
  renderSkill,
  type SessionRecord,
  SKILL_LEVELS,
  SKILL_STATUSES,
  type SkillInput,
  skillOf,
  type VaultNote,
  VaultTree,
} from '@askesis/vault-domain';
import { safeName } from '../shared/names.js';
import { hunk, read } from '../shared/note-edits.js';
import {
  buildConceptRef,
  collectCourseIndexData,
  isLessonDone,
  resolveNoteRef,
} from './courses.js';
import type {
  LearningConceptRef,
  LearningCourseRef,
  LearningExpressionRef,
  LearningSkillRef,
  LearningSkillSummary,
  UpsertSkillPlan,
} from './learning-types.js';

export function listSkills(
  notes: VaultNote[],
  sessions: SessionRecord[],
): LearningSkillSummary[] {
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const resolver = noteResolver(notes);
  const historyMap = histories(sessions);
  const courseData = collectCourseIndexData(notes);

  const skillNotes = notes
    .filter((n) => n.skill)
    .sort((a, b) => a.path.localeCompare(b.path));

  const coursesBySkill = new Map<string, VaultNote[]>();
  for (const s of skillNotes) coursesBySkill.set(s.path, []);
  for (const course of courseData.courseIndexes) {
    for (const sp of courseData.skillsByCourse.get(course.path) ?? []) {
      coursesBySkill.get(sp)?.push(course);
    }
  }

  const conceptsBySkill = new Map<string, Map<string, VaultNote>>();
  for (const s of skillNotes) conceptsBySkill.set(s.path, new Map());

  for (const s of skillNotes) {
    const map = conceptsBySkill.get(s.path)!;
    for (const course of coursesBySkill.get(s.path) ?? []) {
      for (const concept of courseData.conceptsByCourse.get(course.path) ??
        []) {
        map.set(concept.path, concept);
      }
    }
  }

  for (const note of notes) {
    if (!note.concept) continue;
    const skillRefs: string[] = [];
    const fmSkills = note.frontmatter.skills;
    if (Array.isArray(fmSkills)) {
      for (const item of fmSkills) {
        if (typeof item === 'string') {
          const target = resolveNoteRef(item, note.path, byPath, resolver);
          if (target?.skill) skillRefs.push(target.path);
        }
      }
    }
    for (const link of note.links) {
      const resolved = resolver.resolve(note.path, link);
      if (resolved && byPath.get(resolved)?.skill) skillRefs.push(resolved);
    }
    for (const sp of skillRefs) {
      conceptsBySkill.get(sp)?.set(note.path, note);
    }
  }

  const baseSummaries = new Map<
    string,
    Omit<LearningSkillSummary, 'dependsOn' | 'unlocks'> & {
      dependsOnPaths: string[];
    }
  >();

  for (const s of skillNotes) {
    const parsed = skillOf(s)?.fields ?? {
      track: 'General',
      targetLevel: 'proficient' as const,
      status: 'active' as const,
      dependsOn: [],
    };
    const linkedCourseNotes = (coursesBySkill.get(s.path) ?? []).sort((a, b) =>
      a.path.localeCompare(b.path),
    );
    const linkedCourses: LearningCourseRef[] = linkedCourseNotes.map((c) => {
      const meta = courseMetaOf(c)?.fields;
      const lessons = courseData.lessonsByCourse.get(c.path) ?? [];
      return {
        path: c.path,
        title: c.title,
        status: meta?.status ?? 'planned',
        platform: meta?.platform ?? null,
        lessonCount: lessons.length,
        lessonsComplete: lessons.filter(isLessonDone).length,
      };
    });

    const conceptNotes = [
      ...(conceptsBySkill.get(s.path)?.values() ?? []),
    ].sort((a, b) => a.path.localeCompare(b.path));
    const linkedConcepts: LearningConceptRef[] = conceptNotes.map((c) =>
      buildConceptRef(c, notes, sessions, historyMap),
    );

    const exprMap = new Map<string, VaultNote>();
    for (const c of linkedCourseNotes) {
      for (const e of courseData.expressionsByCourse.get(c.path) ?? []) {
        exprMap.set(e.path, e);
      }
    }
    for (const c of conceptNotes) {
      for (const e of courseData.expressionsByConcept.get(c.path) ?? []) {
        exprMap.set(e.path, e);
      }
    }
    const linkedExpressions: LearningExpressionRef[] = [...exprMap.values()]
      .sort((a, b) => a.path.localeCompare(b.path))
      .map((e) => ({
        path: e.path,
        title: e.title,
        kind: e.expressionKind,
        status: e.expressionStatus ?? 'draft',
      }));

    const derived = deriveSkillMastery({
      courses: linkedCourses.map((c) => ({
        status: c.status,
        lessonCount: c.lessonCount,
        lessonsComplete: c.lessonsComplete,
      })),
      concepts: linkedConcepts.map((c) => ({
        completedSteps: c.completedSteps,
        mastery: c.mastery,
      })),
    });

    const dependsOnPaths: string[] = [];
    for (const ref of parsed.dependsOn) {
      const target = resolveNoteRef(ref, s.path, byPath, resolver);
      if (target?.skill && target.path !== s.path) {
        if (!dependsOnPaths.includes(target.path)) {
          dependsOnPaths.push(target.path);
        }
      }
    }

    baseSummaries.set(s.path, {
      path: s.path,
      title: s.title,
      track: parsed.track,
      targetLevel: parsed.targetLevel,
      status: parsed.status,
      mastery: derived.score,
      level: derived.level,
      courseScore: derived.courseScore,
      conceptScore: derived.conceptScore,
      coursesCompleted: derived.coursesCompleted,
      coursesTotal: derived.coursesTotal,
      conceptsCount: derived.conceptsCount,
      climbPercent: derived.climbPercent,
      linkedCourses,
      linkedConcepts,
      linkedExpressions,
      dependsOnPaths,
    });
  }

  const refOf = (path: string): LearningSkillRef | null => {
    const b = baseSummaries.get(path);
    if (!b) return null;
    return {
      path: b.path,
      title: b.title,
      track: b.track,
      mastery: b.mastery,
      level: b.level,
      targetLevel: b.targetLevel,
    };
  };

  const unlocksByPath = new Map<string, string[]>();
  for (const s of skillNotes) unlocksByPath.set(s.path, []);
  for (const [path, base] of baseSummaries) {
    for (const dep of base.dependsOnPaths) {
      unlocksByPath.get(dep)?.push(path);
    }
  }

  return skillNotes.map((s) => {
    const base = baseSummaries.get(s.path)!;
    const { dependsOnPaths, ...rest } = base;
    return {
      ...rest,
      dependsOn: dependsOnPaths
        .map(refOf)
        .filter((x): x is LearningSkillRef => x !== null),
      unlocks: (unlocksByPath.get(s.path) ?? [])
        .sort()
        .map(refOf)
        .filter((x): x is LearningSkillRef => x !== null),
    };
  });
}

export function planUpsertSkill(
  tree: VaultTree,
  notes: VaultNote[],
  input: SkillInput,
  date: string,
): UpsertSkillPlan {
  const errors: string[] = [];
  const warnings: string[] = [];
  const empty = (): UpsertSkillPlan => ({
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
    errors.push('title must be a valid non-empty skill title');
    return empty();
  }
  if (input.target_level !== undefined && !isSkillLevel(input.target_level)) {
    errors.push(`target_level must be one of ${SKILL_LEVELS.join(', ')}`);
  }
  if (input.status !== undefined && !isSkillStatus(input.status)) {
    errors.push(`status must be one of ${SKILL_STATUSES.join(', ')}`);
  }

  const path = posix.join(LEARNING_SKILLS_FOLDER, `${title}.md`);
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const resolver = noteResolver(notes);
  const resolvedDependsOn: string[] = [];
  for (const dep of input.depends_on ?? []) {
    const target = resolveNoteRef(dep, path, byPath, resolver);
    if (!target || !target.skill) {
      errors.push(`depends_on: "${dep}" is not an existing skill note`);
    } else if (target.path === path) {
      errors.push(`depends_on: "${dep}" cannot depend on itself`);
    } else if (!resolvedDependsOn.includes(target.path)) {
      resolvedDependsOn.push(target.path);
    }
  }
  if (errors.length) return empty();

  const rendered = renderSkill(
    {
      ...input,
      title,
      depends_on: resolvedDependsOn,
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
