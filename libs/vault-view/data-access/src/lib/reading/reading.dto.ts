export type ReadingTrackDto = 'growth' | 'fun';
export type ReadingFormatDto = 'book' | 'article' | 'comic';
export type ReadingStatusDto =
  'planned' | 'reading' | 'read' | 'paused' | 'dropped';

export interface ReadingProfileDto {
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

export interface ReadingNoteRefDto {
  path: string;
  title: string;
}

export interface ReadingSkillRefDto {
  path: string;
  title: string;
  track: string;
  mastery: number;
}

export interface ReadingConceptRefDto {
  path: string;
  title: string;
  completedSteps: number;
  mastery: string;
}

export interface ReadingExpressionRefDto {
  path: string;
  title: string;
  kind: string | null;
  status: string;
}

export interface ReadingItemDto {
  path: string;
  version: string;
  title: string;
  author: string | null;
  track: ReadingTrackDto;
  format: ReadingFormatDto;
  status: ReadingStatusDto;
  categories: string[];
  targetYear: number | null;
  finishedYear: number | null;
  rating: number | null;
  currentPage: number | null;
  totalPages: number | null;
  progressPercent: number | null;
  url: string | null;
  estimatedMinutes: number | null;
  distillCandidate: boolean;
  rawSource: ReadingNoteRefDto | null;
  linkedSkills: ReadingSkillRefDto[];
  linkedAreas: ReadingNoteRefDto[];
  linkedGoals: ReadingNoteRefDto[];
  concepts: ReadingConceptRefDto[];
  expressions: ReadingExpressionRefDto[];
  takeaways: string;
  inGraph?: boolean;
}

export interface ReadingCategoryCountDto {
  category: string;
  count: number;
}

export interface ReadingAnalyticsBucketDto {
  finishedCount: number;
  byFormat: Record<ReadingFormatDto, number>;
  byTrack: Record<ReadingTrackDto, number>;
  growthRatio: number | null;
  pagesFinished: number;
  pagesInProgress: number;
  averageRating: number | null;
  ratedCount: number;
  categoryBreakdown: ReadingCategoryCountDto[];
  distillCandidates: number;
  distillConverted: number;
}

export interface ReadingYearAnalyticsDto extends ReadingAnalyticsBucketDto {
  year: number;
}

export interface ReadingAnalyticsDto {
  overall: ReadingAnalyticsBucketDto;
  byYear: ReadingYearAnalyticsDto[];
  selectedYear: ReadingYearAnalyticsDto | null;
}

export interface ReadingOperationalPatchDto {
  status?: ReadingStatusDto;
  currentPage?: number | null;
  totalPages?: number | null;
  rating?: number | null;
  distillCandidate?: boolean;
  finishedYear?: number | null;
}

export interface UpdateReadingItemRequestDto {
  path: string;
  version: string;
  patch: ReadingOperationalPatchDto;
}

export interface UpdateReadingItemResponseDto {
  item: ReadingItemDto;
  analytics?: ReadingAnalyticsDto;
}

export interface ReadingViewDto {
  generatedAt: string;
  vaultName: string;
  profile: ReadingProfileDto | null;
  items: ReadingItemDto[];
  analytics?: ReadingAnalyticsDto;
}
