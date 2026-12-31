import type {
  ClimbStep,
  CourseStatus,
  DerivedSkillLevel,
  ExpressionKind,
  ExpressionStatus,
  LessonStatus,
  Mastery,
  SkillLevel,
  SkillStatus,
  TranscriptFormat,
} from '@askesis/vault-domain';
import type { NoteEdit } from '../shared/note-edits.js';
import type { NoteWrites } from '../shared/writes.js';

export interface LearningProfileView {
  path: string;
  area: string;
  weeklyCapacityHours: number | null;
  focusHorizon: string | null;
  priorities: string[];
  preferences: string[];
  preferredPlatforms: string[];
  updated: string | null;
  body: string;
}

export interface LearningConceptRef {
  path: string;
  title: string;
  mastery: Mastery;
  completedSteps: number;
  climbPercent: number;
  nextStep: ClimbStep | null;
}

export interface LearningExpressionRef {
  path: string;
  title: string;
  kind: ExpressionKind | null;
  status: ExpressionStatus;
}

export interface LearningLessonView {
  path: string;
  title: string;
  status: string | null;
  completed: boolean;
  order: number | null;
}

export interface LearningCourseRef {
  path: string;
  title: string;
  status: CourseStatus;
  platform: string | null;
  lessonCount: number;
  lessonsComplete: number;
}

export interface LearningSkillRef {
  path: string;
  title: string;
  track: string;
  mastery: number;
  level: DerivedSkillLevel;
  targetLevel: SkillLevel;
}

export interface LearningSkillSummary {
  path: string;
  title: string;
  track: string;
  targetLevel: SkillLevel;
  status: SkillStatus;
  mastery: number;
  level: DerivedSkillLevel;
  courseScore: number;
  conceptScore: number;
  coursesCompleted: number;
  coursesTotal: number;
  conceptsCount: number;
  climbPercent: number;
  dependsOn: LearningSkillRef[];
  unlocks: LearningSkillRef[];
  linkedCourses: LearningCourseRef[];
  linkedConcepts: LearningConceptRef[];
  linkedExpressions: LearningExpressionRef[];
}

export interface LearningCourseSummary {
  path: string;
  title: string;
  status: CourseStatus;
  platform: string | null;
  url: string | null;
  targetPeriod: string | null;
  estimatedHours: number | null;
  lessonCount: number;
  lessonsComplete: number;
  lessons: LearningLessonView[];
  linkedSkills: LearningSkillRef[];
  concepts: LearningConceptRef[];
  expressions: LearningExpressionRef[];
}

export interface LearningView {
  generatedAt: string;
  profile: LearningProfileView | null;
  skills: LearningSkillSummary[];
  courses: LearningCourseSummary[];
}

export interface UpsertAreaProfilePlan extends NoteWrites {
  path: string | null;
  warnings: string[];
  edits: NoteEdit[];
}

export interface UpsertSkillPlan extends NoteWrites {
  path: string | null;
  warnings: string[];
  edits: NoteEdit[];
}

export interface CourseFilter {
  status?: CourseStatus;
  skill?: string;
  platform?: string;
}

export interface UpsertCourseInput {
  title: string;
  status?: CourseStatus;
  platform?: string;
  url?: string;
  target_period?: string;
  estimated_hours?: number | null;
  skills?: string[];
  body?: string;
  folder?: string;
}

export interface UpsertCoursePlan extends NoteWrites {
  path: string | null;
  folder: string | null;
  warnings: string[];
  edits: NoteEdit[];
}

export interface IngestCourseLessonInput {
  title: string;
  content?: string;
  source_path?: string;
  format?: TranscriptFormat;
  status?: LessonStatus;
}

export interface IngestCourseInput {
  course: string;
  lessons: IngestCourseLessonInput[];
  status?: CourseStatus;
  platform?: string;
  url?: string;
  target_period?: string;
  estimated_hours?: number | null;
  skills?: string[];
  folder?: string;
  overwrite?: boolean;
}

export interface IngestCoursePlan extends NoteWrites {
  coursePath: string | null;
  folder: string | null;
  lessonPaths: string[];
  warnings: string[];
  edits: NoteEdit[];
}
