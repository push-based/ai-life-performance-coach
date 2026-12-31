import { posix } from '@askesis/util-path';
import type { Mastery } from '../climb/mastery.js';
import { yamlString } from '../note/md.js';
import type { VaultNote } from '../note/note.js';
import { PARA_FOLDERS } from '../note/para.js';

export const AREA_PROFILE_TYPE = 'area-profile';
export const AREA_PROFILES_FILENAME = 'Profile.md';
export const SKILL_TYPE = 'skill';
export const LEARNING_SKILLS_FOLDER = posix.join(
  PARA_FOLDERS.areas,
  'Learning',
  'Skills',
);
export const COURSE_TYPE = 'course';
export const COURSES_RAW_FOLDER = posix.join(
  PARA_FOLDERS.resources,
  '0.Raw',
  'Courses',
);

export const COURSE_STATUSES = [
  'planned',
  'active',
  'completed',
  'paused',
] as const;

export const LESSON_STATUSES = [
  'todo',
  'in-progress',
  'done',
  'completed',
  'finished',
] as const;

export const SKILL_LEVELS = [
  'awareness',
  'foundational',
  'proficient',
  'advanced',
  'mastery',
] as const;

export const SKILL_STATUSES = [
  'planned',
  'active',
  'paused',
  'achieved',
] as const;

export type CourseStatus = (typeof COURSE_STATUSES)[number];
export type LessonStatus = (typeof LESSON_STATUSES)[number];
export type SkillLevel = (typeof SKILL_LEVELS)[number];
export type SkillStatus = (typeof SKILL_STATUSES)[number];
export type DerivedSkillLevel = 'unstarted' | SkillLevel;

export interface AreaProfileFields {
  area: string | null;
  weeklyCapacityHours: number | null;
  focusHorizon: string | null;
  priorities: string[];
  preferences: string[];
  preferredPlatforms: string[];
  updated: string | null;
}

export interface SkillFields {
  track: string;
  targetLevel: SkillLevel;
  status: SkillStatus;
  dependsOn: string[];
}

export interface CourseMetaFields {
  status: CourseStatus;
  platform: string | null;
  url: string | null;
  targetPeriod: string | null;
  estimatedHours: number | null;
  skills: string[];
}

export interface SkillCourseProgressInput {
  status: CourseStatus;
  lessonCount: number;
  lessonsComplete: number;
}

export interface SkillConceptProgressInput {
  completedSteps: number;
  mastery: Mastery;
}

export interface SkillMasteryInput {
  courses: SkillCourseProgressInput[];
  concepts: SkillConceptProgressInput[];
}

export interface DerivedSkillMastery {
  score: number;
  level: DerivedSkillLevel;
  courseScore: number;
  conceptScore: number;
  coursesCompleted: number;
  coursesTotal: number;
  conceptsCount: number;
  climbPercent: number;
}

export interface AreaProfileInput {
  area: string;
  weekly_capacity_hours?: number | null;
  focus_horizon?: string | null;
  priorities?: string[];
  preferences?: string[];
  preferred_platforms?: string[];
  body?: string;
}

export interface SkillInput {
  title: string;
  track?: string;
  target_level?: SkillLevel;
  status?: SkillStatus;
  depends_on?: string[];
  body?: string;
}

const MASTERY_FLOOR: Record<Mastery, number> = {
  unsparred: 0,
  attempted: 0.25,
  tier1_passed: 0.6,
  tier2_passed: 0.85,
};

export function isCourseStatus(value: unknown): value is CourseStatus {
  return (
    typeof value === 'string' &&
    (COURSE_STATUSES as readonly string[]).includes(value)
  );
}

export function isLessonStatus(value: unknown): value is LessonStatus {
  return (
    typeof value === 'string' &&
    (LESSON_STATUSES as readonly string[]).includes(value)
  );
}

export function isSkillLevel(value: unknown): value is SkillLevel {
  return (
    typeof value === 'string' &&
    (SKILL_LEVELS as readonly string[]).includes(value)
  );
}

export function isSkillStatus(value: unknown): value is SkillStatus {
  return (
    typeof value === 'string' &&
    (SKILL_STATUSES as readonly string[]).includes(value)
  );
}

function optionalTrimmed(v: unknown): string | null | undefined {
  if (v === undefined || v === null) return null;
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    return v.toISOString().slice(0, 10);
  }
  if (typeof v !== 'string') return undefined;
  const trimmed = v.trim();
  return trimmed ? trimmed : null;
}

function optionalNonNegativeNumber(v: unknown): number | null | undefined {
  if (v === undefined || v === null || v === '') return null;
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  if (!Number.isFinite(n) || n < 0) return undefined;
  return n;
}

function stringList(v: unknown): string[] | null {
  if (v === undefined || v === null) return [];
  if (typeof v === 'string') {
    const trimmed = v.trim();
    return trimmed ? [trimmed] : [];
  }
  if (Array.isArray(v) && v.every((item) => typeof item === 'string')) {
    return v.map((item) => item.trim()).filter(Boolean);
  }
  return null;
}

export function areaProfilePath(area: string): string {
  return posix.join(PARA_FOLDERS.areas, area.trim(), AREA_PROFILES_FILENAME);
}

export function areaProfileOf(
  note: Pick<VaultNote, 'frontmatter'>,
): { fields: AreaProfileFields; problems: string[] } | null {
  const fm = note.frontmatter;
  if (fm.type !== AREA_PROFILE_TYPE) return null;
  const problems: string[] = [];

  const area = optionalTrimmed(fm.area);
  if (area === undefined) problems.push('area must be a string');

  const weeklyCapacityHours = optionalNonNegativeNumber(
    fm.weekly_capacity_hours,
  );
  if (weeklyCapacityHours === undefined) {
    problems.push('weekly_capacity_hours must be a non-negative number');
  }

  const focusHorizon = optionalTrimmed(fm.focus_horizon);
  if (focusHorizon === undefined) {
    problems.push('focus_horizon must be a string');
  }

  const priorities = stringList(fm.priorities);
  if (priorities === null)
    problems.push('priorities must be a list of strings');

  const preferences = stringList(fm.preferences);
  if (preferences === null) {
    problems.push('preferences must be a list of strings');
  }

  const preferredPlatforms = stringList(fm.preferred_platforms);
  if (preferredPlatforms === null) {
    problems.push('preferred_platforms must be a list of strings');
  }

  const updated = optionalTrimmed(fm.updated);
  if (updated === undefined) problems.push('updated must be a string');

  return {
    fields: {
      area: area ?? null,
      weeklyCapacityHours: weeklyCapacityHours ?? null,
      focusHorizon: focusHorizon ?? null,
      priorities: priorities ?? [],
      preferences: preferences ?? [],
      preferredPlatforms: preferredPlatforms ?? [],
      updated: updated ?? null,
    },
    problems,
  };
}

export function skillOf(
  note: Pick<VaultNote, 'frontmatter'>,
): { fields: SkillFields; problems: string[] } | null {
  const fm = note.frontmatter;
  if (fm.type !== SKILL_TYPE) return null;
  const problems: string[] = [];

  const rawTrack = optionalTrimmed(fm.track);
  if (rawTrack === undefined) problems.push('track must be a string');
  const track = rawTrack ?? 'General';

  let targetLevel: SkillLevel = 'proficient';
  if (fm.target_level !== undefined && fm.target_level !== null) {
    if (isSkillLevel(fm.target_level)) {
      targetLevel = fm.target_level;
    } else {
      problems.push(`target_level must be one of ${SKILL_LEVELS.join(', ')}`);
    }
  }

  let status: SkillStatus = 'active';
  if (fm.status !== undefined && fm.status !== null) {
    if (isSkillStatus(fm.status)) {
      status = fm.status;
    } else {
      problems.push(`status must be one of ${SKILL_STATUSES.join(', ')}`);
    }
  }

  const dependsOn = stringList(fm.depends_on);
  if (dependsOn === null) problems.push('depends_on must be a list of strings');

  return {
    fields: {
      track,
      targetLevel,
      status,
      dependsOn: dependsOn ?? [],
    },
    problems,
  };
}

export function courseMetaOf(
  note: Pick<VaultNote, 'frontmatter'>,
): { fields: CourseMetaFields; problems: string[] } | null {
  const fm = note.frontmatter;
  if (fm.type !== COURSE_TYPE && fm.raw_role !== 'course-index') return null;
  const problems: string[] = [];

  let status: CourseStatus = 'planned';
  if (fm.status !== undefined && fm.status !== null) {
    if (isCourseStatus(fm.status)) {
      status = fm.status;
    } else {
      problems.push(`status must be one of ${COURSE_STATUSES.join(', ')}`);
    }
  }

  const platform = optionalTrimmed(fm.platform);
  if (platform === undefined) problems.push('platform must be a string');

  const url = optionalTrimmed(fm.url);
  if (url === undefined) problems.push('url must be a string');

  const targetPeriod = optionalTrimmed(fm.target_period);
  if (targetPeriod === undefined) {
    problems.push('target_period must be a string');
  }

  const estimatedHours = optionalNonNegativeNumber(fm.estimated_hours);
  if (estimatedHours === undefined) {
    problems.push('estimated_hours must be a non-negative number');
  }

  const skills = stringList(fm.skills);
  if (skills === null) problems.push('skills must be a list of strings');

  return {
    fields: {
      status,
      platform: platform ?? null,
      url: url ?? null,
      targetPeriod: targetPeriod ?? null,
      estimatedHours: estimatedHours ?? null,
      skills: skills ?? [],
    },
    problems,
  };
}

function levelForScore(score: number): DerivedSkillLevel {
  if (score <= 0) return 'unstarted';
  if (score <= 24) return 'awareness';
  if (score <= 49) return 'foundational';
  if (score <= 74) return 'proficient';
  if (score <= 89) return 'advanced';
  return 'mastery';
}

export function deriveSkillMastery(
  input: SkillMasteryInput,
): DerivedSkillMastery {
  const coursesTotal = input.courses.length;
  const conceptsCount = input.concepts.length;

  let coursesCompleted = 0;
  let courseSum = 0;
  for (const c of input.courses) {
    const completed =
      c.status === 'completed' ||
      (c.lessonCount > 0 && c.lessonsComplete >= c.lessonCount);
    if (completed) coursesCompleted += 1;
    if (c.lessonCount > 0) {
      const ratio = Math.min(1, Math.max(0, c.lessonsComplete / c.lessonCount));
      courseSum += ratio * 100;
    } else if (c.status === 'completed') {
      courseSum += 100;
    }
  }
  const rawCourseScore = coursesTotal > 0 ? courseSum / coursesTotal : 0;

  let conceptSum = 0;
  let climbSum = 0;
  for (const c of input.concepts) {
    const stepRatio = Math.min(7, Math.max(0, c.completedSteps)) / 7;
    climbSum += stepRatio * 100;
    const floor = MASTERY_FLOOR[c.mastery] ?? 0;
    conceptSum += Math.max(stepRatio, floor) * 100;
  }
  const rawConceptScore = conceptsCount > 0 ? conceptSum / conceptsCount : 0;
  const climbPercent =
    conceptsCount > 0 ? Math.round(climbSum / conceptsCount) : 0;

  let score = 0;
  if (coursesTotal > 0 && conceptsCount > 0) {
    score = Math.round(0.35 * rawCourseScore + 0.65 * rawConceptScore);
  } else if (conceptsCount > 0) {
    score = Math.round(rawConceptScore);
  } else if (coursesTotal > 0) {
    score = Math.min(50, Math.round(0.5 * rawCourseScore));
  }

  return {
    score,
    level: levelForScore(score),
    courseScore: Math.round(rawCourseScore),
    conceptScore: Math.round(rawConceptScore),
    coursesCompleted,
    coursesTotal,
    conceptsCount,
    climbPercent,
  };
}

function yamlListLines(key: string, values: string[]): string[] {
  return values.length
    ? [`${key}:`, ...values.map((v) => `  - ${yamlString(v)}`)]
    : [`${key}: []`];
}

export function renderAreaProfile(
  input: AreaProfileInput,
  date: string,
): string {
  const area = input.area.trim();
  const lines = [
    '---',
    `title: ${yamlString(`${area} Profile`)}`,
    `type: ${yamlString(AREA_PROFILE_TYPE)}`,
    `area: ${yamlString(area)}`,
  ];
  if (
    input.weekly_capacity_hours !== undefined &&
    input.weekly_capacity_hours !== null
  ) {
    lines.push(`weekly_capacity_hours: ${input.weekly_capacity_hours}`);
  }
  if (input.focus_horizon?.trim()) {
    lines.push(`focus_horizon: ${yamlString(input.focus_horizon.trim())}`);
  }
  lines.push(
    ...yamlListLines('priorities', input.priorities ?? []),
    ...yamlListLines('preferences', input.preferences ?? []),
    ...yamlListLines('preferred_platforms', input.preferred_platforms ?? []),
    `updated: ${yamlString(date)}`,
    '---',
    '',
    `# ${area} Profile`,
  );
  if (input.body?.trim()) lines.push('', input.body.trim());
  return `${lines.join('\n')}\n`;
}

export function renderSkill(input: SkillInput, date: string): string {
  const track = input.track?.trim() || 'General';
  const targetLevel: SkillLevel = input.target_level ?? 'proficient';
  const status: SkillStatus = input.status ?? 'active';
  const dependsOn = input.depends_on ?? [];
  const lines = [
    '---',
    `title: ${yamlString(input.title.trim())}`,
    `type: ${yamlString(SKILL_TYPE)}`,
    `track: ${yamlString(track)}`,
    `target_level: ${yamlString(targetLevel)}`,
    `status: ${yamlString(status)}`,
    ...yamlListLines('depends_on', dependsOn),
    `created: ${yamlString(date)}`,
    '---',
    '',
    `# ${input.title.trim()}`,
  ];
  if (input.body?.trim()) lines.push('', input.body.trim());
  return `${lines.join('\n')}\n`;
}

export const COURSE_LESSON_FRONTMATTER_KEYS = [
  'status',
  'completed',
  'watched',
  'order',
] as const;

export function isCourseLessonPath(path: string): boolean {
  if (!path.startsWith(`${COURSES_RAW_FOLDER}/`)) return false;
  const parts = path.split('/');
  if (parts.length < 5) return false;
  if (parts.length === 5) {
    const base = parts[4].replace(/\.md$/i, '').toLowerCase();
    const folder = parts[3].toLowerCase();
    if (base === 'index' || base === 'text' || base === folder) return false;
  }
  return true;
}
