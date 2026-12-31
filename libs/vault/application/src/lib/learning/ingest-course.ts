import { posix } from '@askesis/util-path';
import {
  COURSE_STATUSES,
  COURSES_RAW_FOLDER,
  type CourseStatus,
  isCourseStatus,
  isLessonStatus,
  LESSON_STATUSES,
  type LessonStatus,
  normalizeTranscript,
  noteResolver,
  type TranscriptFormat,
  type VaultNote,
  VaultTree,
  yamlString,
} from '@askesis/vault-domain';
import { safeName } from '../shared/names.js';
import { hunk, read } from '../shared/note-edits.js';
import {
  isValidCourseFolder,
  renderCourseIndex,
  resolveNoteRef,
} from './courses.js';
import type { IngestCourseInput, IngestCoursePlan } from './learning-types.js';

function slugifyLesson(title: string): string {
  const cleaned = (safeName(title) ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'lesson';
}

function inferFormat(
  sourcePath?: string,
  explicit?: TranscriptFormat,
): TranscriptFormat | undefined {
  if (explicit) return explicit;
  if (!sourcePath) return undefined;
  const ext = posix.extname(sourcePath).toLowerCase();
  if (ext === '.srt') return 'srt';
  if (ext === '.vtt') return 'vtt';
  if (ext === '.txt') return 'txt';
  if (ext === '.md') return 'md';
  return undefined;
}

function renderLessonNote(input: {
  title: string;
  coursePath: string;
  order: number;
  status: LessonStatus;
  transcript: string;
  sourcePath?: string;
}): string {
  const lines = [
    '---',
    `title: ${yamlString(input.title)}`,
    'raw_role: "lesson"',
    `course: ${yamlString(input.coursePath)}`,
    `order: ${input.order}`,
    `status: ${yamlString(input.status)}`,
  ];
  if (input.sourcePath) {
    lines.push(`converted_from: ${yamlString(input.sourcePath)}`);
  }
  lines.push('---', '', `# ${input.title}`);
  if (input.transcript) lines.push('', input.transcript);
  return `${lines.join('\n')}\n`;
}

export function planIngestCourse(
  tree: VaultTree,
  notes: VaultNote[],
  input: IngestCourseInput,
  date: string,
  sourceTexts: Record<string, string> = {},
): IngestCoursePlan {
  const errors: string[] = [];
  const warnings: string[] = [];
  const empty = (): IngestCoursePlan => ({
    coursePath: null,
    folder: null,
    lessonPaths: [],
    errors,
    warnings,
    edits: [],
    originals: {},
    writes: {},
    created: [],
  });

  const courseTitle = safeName(input.course ?? '');
  if (!courseTitle) {
    errors.push('course must be a valid non-empty course title');
    return empty();
  }
  if (!Array.isArray(input.lessons) || input.lessons.length === 0) {
    errors.push('lessons must include at least one lesson');
    return empty();
  }
  const status: CourseStatus = input.status ?? 'active';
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

  const folder = input.folder?.trim()
    ? posix.normalize(input.folder.trim().replace(/\/+$/, ''))
    : posix.join(COURSES_RAW_FOLDER, courseTitle);
  if (!isValidCourseFolder(folder)) {
    errors.push(
      `folder "${folder}" must stay under ${COURSES_RAW_FOLDER} without hidden or parent segments`,
    );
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

  const prepared: {
    title: string;
    path: string;
    order: number;
    status: LessonStatus;
    transcript: string;
    sourcePath?: string;
  }[] = [];

  input.lessons.forEach((lesson, idx) => {
    const at = `lessons[${idx}]`;
    const lTitle = safeName(lesson.title ?? '');
    if (!lTitle) {
      errors.push(`${at}: title must be a non-empty string`);
      return;
    }
    const lStatus: LessonStatus = lesson.status ?? 'todo';
    if (!isLessonStatus(lStatus)) {
      errors.push(`${at}: status must be one of ${LESSON_STATUSES.join(', ')}`);
      return;
    }
    let rawText: string | null = null;
    if (lesson.source_path) {
      if (lesson.source_path in sourceTexts) {
        rawText = sourceTexts[lesson.source_path];
      } else if (tree.exists(lesson.source_path)) {
        rawText = read(tree, lesson.source_path);
      } else {
        errors.push(`${at}: source_path "${lesson.source_path}" was not found`);
        return;
      }
    } else if (typeof lesson.content === 'string') {
      rawText = lesson.content;
    } else {
      errors.push(`${at}: provide either content or source_path`);
      return;
    }

    const transcript = normalizeTranscript(
      rawText,
      inferFormat(lesson.source_path, lesson.format),
    );
    if (!transcript) {
      warnings.push(`${at}: normalized transcript for "${lTitle}" is empty`);
    }
    const order = idx + 1;
    const prefix = String(order).padStart(2, '0');
    const lessonPath = posix.join(
      folder,
      `${prefix}-${slugifyLesson(lTitle)}.md`,
    );
    if (tree.exists(lessonPath) && !input.overwrite) {
      errors.push(
        `${at}: ${lessonPath} already exists (pass overwrite: true to update it)`,
      );
      return;
    }
    prepared.push({
      title: lTitle,
      path: lessonPath,
      order,
      status: lStatus,
      transcript,
      sourcePath: lesson.source_path,
    });
  });

  if (errors.length) return empty();

  const coursePath = posix.join(folder, 'index.md');
  const originals: Record<string, string> = {};
  const writes: Record<string, string> = {};
  const created: string[] = [];

  const indexContent = renderCourseIndex(
    {
      title: courseTitle,
      status,
      platform: input.platform,
      url: input.url,
      target_period: input.target_period,
      estimated_hours: input.estimated_hours,
      skills: resolvedSkills,
      lessonLinks: prepared.map((p) => ({ path: p.path, title: p.title })),
    },
    date,
  );

  if (tree.exists(coursePath)) {
    const before = read(tree, coursePath);
    originals[coursePath] = before;
    if (before !== indexContent) writes[coursePath] = indexContent;
  } else {
    writes[coursePath] = indexContent;
    created.push(coursePath);
  }

  for (const lesson of prepared) {
    const content = renderLessonNote({
      title: lesson.title,
      coursePath,
      order: lesson.order,
      status: lesson.status,
      transcript: lesson.transcript,
      sourcePath: lesson.sourcePath,
    });
    if (tree.exists(lesson.path)) {
      const before = read(tree, lesson.path);
      originals[lesson.path] = before;
      if (before !== content) writes[lesson.path] = content;
    } else {
      writes[lesson.path] = content;
      created.push(lesson.path);
    }
  }

  const edits = Object.entries(writes).flatMap(([p, after]) =>
    hunk(p, originals[p] ?? '', after, 0),
  );

  return {
    coursePath,
    folder,
    lessonPaths: prepared.map((p) => p.path),
    errors,
    warnings,
    edits,
    originals,
    writes,
    created,
  };
}
