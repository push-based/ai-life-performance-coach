import '@angular/compiler';
import { DOCUMENT } from '@angular/common';
import { Injector, runInInjectionContext, signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import {
  LearningStore,
  type LearningCourseDto,
  type LearningCourseStatusFilter,
  type LearningProfileDto,
  type LearningSkillDto,
  type LearningTab,
} from '@askesis/vault-view-data-access';
import { LearningFeatureComponent } from './learning.component.js';

const PROFILE: LearningProfileDto = {
  path: '2.Areas/Learning/Profile.md',
  area: 'Learning',
  weeklyCapacityHours: 6,
  focusHorizon: '2026-Q4',
  priorities: ['Systems'],
  preferences: ['Hands-on'],
  preferredPlatforms: ['MIT OCW'],
  updated: '2026-10-01',
  body: 'Focus on fundamentals.',
};

const SKILL: LearningSkillDto = {
  path: '2.Areas/Learning/Skills/Distributed Consensus.md',
  title: 'Distributed Consensus',
  track: 'Systems',
  targetLevel: 'advanced',
  status: 'active',
  mastery: 57,
  level: 'proficient',
  courseScore: 50,
  conceptScore: 60,
  coursesCompleted: 0,
  coursesTotal: 1,
  conceptsCount: 1,
  climbPercent: 43,
  dependsOn: [],
  unlocks: [],
  linkedCourses: [],
  linkedConcepts: [],
  linkedExpressions: [],
};

const COURSE: LearningCourseDto = {
  path: '3.Resources/0.Raw/Courses/MIT Distributed Systems/index.md',
  title: 'MIT Distributed Systems',
  status: 'active',
  platform: 'MIT OCW',
  url: 'https://example.com',
  targetPeriod: '2026-Q4',
  estimatedHours: 16,
  lessonCount: 2,
  lessonsComplete: 1,
  lessons: [],
  linkedSkills: [],
  concepts: [],
  expressions: [],
};

function createStubStore() {
  const loading = signal(false);
  const error = signal<string | null>(null);
  const vaultName = signal('life');
  const profile = signal<LearningProfileDto | null>(PROFILE);
  const skills = signal<LearningSkillDto[]>([SKILL]);
  const courses = signal<LearningCourseDto[]>([COURSE]);
  const activeTab = signal<LearningTab>('overview');
  const courseStatusFilter = signal<LearningCourseStatusFilter>('all');
  const trackFilter = signal('all');
  const searchQuery = signal('');
  const selectedSkill = signal<LearningSkillDto | null>(null);
  const selectedCourse = signal<LearningCourseDto | null>(null);
  const highlightedPrereq = signal<string | null>(null);

  const filteredSkills = () =>
    searchQuery().trim()
      ? skills().filter((s) =>
          s.title.toLowerCase().includes(searchQuery().trim().toLowerCase()),
        )
      : skills();
  const filteredCourses = () =>
    searchQuery().trim()
      ? courses().filter((c) =>
          c.title.toLowerCase().includes(searchQuery().trim().toLowerCase()),
        )
      : courses();

  const clearSelection = vi.fn(() => {
    selectedSkill.set(null);
    selectedCourse.set(null);
  });
  const clearFilters = vi.fn(() => {
    searchQuery.set('');
    courseStatusFilter.set('all');
    trackFilter.set('all');
  });

  return {
    loading,
    error,
    vaultName,
    profile,
    skills,
    courses,
    activeTab,
    courseStatusFilter,
    trackFilter,
    searchQuery,
    selectedSkill,
    selectedCourse,
    highlightedPrereq,
    tracks: () => ['Systems'],
    trackGroups: () => [{ track: 'Systems', skills: filteredSkills() }],
    filteredSkills,
    filteredCourses,
    courseStatusCounts: () => ({
      all: courses().length,
      active: courses().filter((c) => c.status === 'active').length,
      planned: 0,
      completed: 0,
      paused: 0,
    }),
    courseStatusGroups: () =>
      filteredCourses().length
        ? [
            {
              status: 'active' as const,
              label: 'Active',
              courses: filteredCourses(),
            },
          ]
        : [],
    unlocksByPath: () => new Map(),
    skillsMasteredCount: () => 0,
    averageMastery: () => 57,
    activeCoursesCount: () => 1,
    conceptsDistilledCount: () => 1,
    hasActiveFilters: () =>
      searchQuery().trim().length > 0 ||
      courseStatusFilter() !== 'all' ||
      trackFilter() !== 'all',
    refresh: vi.fn(),
    setActiveTab: (tab: string) => activeTab.set(tab as LearningTab),
    setCourseStatusFilter: (s: LearningCourseStatusFilter) =>
      courseStatusFilter.set(s),
    setTrackFilter: (t: string) => trackFilter.set(t),
    setSearchQuery: (q: string) => searchQuery.set(q),
    clearFilters,
    selectSkill: (p: string) => {
      selectedCourse.set(null);
      selectedSkill.set(skills().find((s) => s.path === p) ?? null);
    },
    selectCourse: (p: string) => {
      selectedSkill.set(null);
      selectedCourse.set(courses().find((c) => c.path === p) ?? null);
    },
    clearSelection,
    setHighlightedPrereq: (p: string | null) => highlightedPrereq.set(p),
  };
}

function createComponent(store: ReturnType<typeof createStubStore>) {
  const doc = { activeElement: null };
  const injector = Injector.create({
    providers: [
      { provide: LearningStore, useValue: store },
      { provide: DOCUMENT, useValue: doc },
    ],
  });
  return runInInjectionContext(injector, () => new LearningFeatureComponent());
}

describe('LearningFeatureComponent', () => {
  it('computes populated, empty, filtered, and selection states accurately', () => {
    const store = createStubStore();
    const cmp = createComponent(store);

    expect(cmp.isCompletelyEmpty()).toBe(false);
    expect(cmp.hasSelection()).toBe(false);
    expect(cmp.tabOptions()).toEqual([
      { value: 'overview', label: 'Overview' },
      { value: 'skills', label: 'Skills (1)' },
      { value: 'courses', label: 'Courses (1)' },
    ]);
    expect(cmp.showSkillsSection()).toBe(true);
    expect(cmp.showCoursesSection()).toBe(true);
    expect(cmp.noFilterMatches()).toBe(false);

    store.setSearchQuery('no-such-skill');
    expect(cmp.noFilterMatches()).toBe(true);
    store.clearFilters();
    expect(cmp.noFilterMatches()).toBe(false);

    store.selectSkill(SKILL.path);
    expect(cmp.hasSelection()).toBe(true);
    expect(cmp.selectedSkillPath()).toBe(SKILL.path);

    cmp.onKeydown({
      key: 'Escape',
      preventDefault: vi.fn(),
    } as unknown as KeyboardEvent);
    expect(store.clearSelection).toHaveBeenCalledTimes(1);

    store.profile.set(null);
    store.skills.set([]);
    store.courses.set([]);
    expect(cmp.isCompletelyEmpty()).toBe(true);

    store.loading.set(true);
    expect(cmp.isCompletelyEmpty()).toBe(false);

    store.loading.set(false);
    store.error.set('Boom');
    expect(cmp.isCompletelyEmpty()).toBe(false);
  });

  it('switches tab visibility between overview, skills, and courses', () => {
    const store = createStubStore();
    const cmp = createComponent(store);

    store.setActiveTab('skills');
    expect(cmp.showSkillsSection()).toBe(true);
    expect(cmp.showCoursesSection()).toBe(false);

    store.setActiveTab('courses');
    expect(cmp.showSkillsSection()).toBe(false);
    expect(cmp.showCoursesSection()).toBe(true);
  });
});
