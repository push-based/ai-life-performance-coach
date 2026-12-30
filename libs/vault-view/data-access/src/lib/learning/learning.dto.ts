export type LearningCourseStatusDto =
  'planned' | 'active' | 'completed' | 'paused';

export type LearningSkillLevelDto =
  'awareness' | 'foundational' | 'proficient' | 'advanced' | 'mastery';

export type LearningDerivedSkillLevelDto = 'unstarted' | LearningSkillLevelDto;

export type LearningSkillStatusDto =
  'planned' | 'active' | 'paused' | 'achieved';

export interface LearningProfileDto {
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

export interface LearningConceptRefDto {
  path: string;
  title: string;
  mastery: 'unsparred' | 'attempted' | 'tier1_passed' | 'tier2_passed';
  completedSteps: number;
  climbPercent: number;
  nextStep: string | null;
}

export interface LearningExpressionRefDto {
  path: string;
  title: string;
  kind: 'blog' | 'linkedin' | 'x' | 'article' | 'presentation' | null;
  status: 'draft' | 'published';
}

export interface LearningLessonDto {
  path: string;
  title: string;
  status: string | null;
  completed: boolean;
  order: number | null;
}

export interface LearningCourseRefDto {
  path: string;
  title: string;
  status: LearningCourseStatusDto;
  platform: string | null;
  lessonCount: number;
  lessonsComplete: number;
}

export interface LearningSkillRefDto {
  path: string;
  title: string;
  track: string;
  mastery: number;
  level: LearningDerivedSkillLevelDto;
  targetLevel: LearningSkillLevelDto;
}

export interface LearningSkillDto {
  path: string;
  title: string;
  track: string;
  targetLevel: LearningSkillLevelDto;
  status: LearningSkillStatusDto;
  mastery: number;
  level: LearningDerivedSkillLevelDto;
  courseScore: number;
  conceptScore: number;
  coursesCompleted: number;
  coursesTotal: number;
  conceptsCount: number;
  climbPercent: number;
  dependsOn: LearningSkillRefDto[];
  unlocks: LearningSkillRefDto[];
  linkedCourses: LearningCourseRefDto[];
  linkedConcepts: LearningConceptRefDto[];
  linkedExpressions: LearningExpressionRefDto[];
}

export interface LearningCourseDto {
  path: string;
  title: string;
  status: LearningCourseStatusDto;
  platform: string | null;
  url: string | null;
  targetPeriod: string | null;
  estimatedHours: number | null;
  lessonCount: number;
  lessonsComplete: number;
  lessons: LearningLessonDto[];
  linkedSkills: LearningSkillRefDto[];
  concepts: LearningConceptRefDto[];
  expressions: LearningExpressionRefDto[];
}

export interface LearningViewDto {
  generatedAt: string;
  vaultName: string;
  profile: LearningProfileDto | null;
  skills: LearningSkillDto[];
  courses: LearningCourseDto[];
}
