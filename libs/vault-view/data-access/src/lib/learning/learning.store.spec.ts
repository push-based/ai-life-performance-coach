import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ShellStore } from '../shell/shell.store.js';
import { initAngularTestEnv, provideTestBase } from '../testing/test-env.js';
import { LearningApiService } from './learning-api.service.js';
import type { LearningViewDto } from './learning.dto.js';
import { LearningStore } from './learning.store.js';

const FIXTURE: LearningViewDto = {
  generatedAt: '2026-10-02T12:00:00.000Z',
  vaultName: 'life',
  profile: {
    path: '2.Areas/Learning/Profile.md',
    area: 'Learning',
    weeklyCapacityHours: 6,
    focusHorizon: '2026-Q4',
    priorities: ['Systems', 'Frontend'],
    preferences: ['Hands-on labs'],
    preferredPlatforms: ['Frontend Masters', 'MIT OCW'],
    updated: '2026-10-01',
    body: 'Focus on fundamentals.',
  },
  skills: [
    {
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
      dependsOn: [
        {
          path: '2.Areas/Learning/Skills/Networking.md',
          title: 'Networking',
          track: 'Systems',
          mastery: 85,
          level: 'advanced',
          targetLevel: 'proficient',
        },
      ],
      unlocks: [],
      linkedCourses: [
        {
          path: '3.Resources/0.Raw/Courses/MIT Distributed Systems/index.md',
          title: 'MIT Distributed Systems',
          status: 'active',
          platform: 'MIT OCW',
          lessonCount: 2,
          lessonsComplete: 1,
        },
      ],
      linkedConcepts: [
        {
          path: '3.Resources/Concepts/Leader Election.md',
          title: 'Leader Election',
          mastery: 'tier1_passed',
          completedSteps: 3,
          climbPercent: 43,
          nextStep: 'elaborate',
        },
      ],
      linkedExpressions: [
        {
          path: '2.Areas/Writing/Raft Deep Dive.md',
          title: 'Raft Deep Dive',
          kind: 'blog',
          status: 'draft',
        },
      ],
    },
    {
      path: '2.Areas/Learning/Skills/Networking.md',
      title: 'Networking',
      track: 'Systems',
      targetLevel: 'proficient',
      status: 'achieved',
      mastery: 85,
      level: 'advanced',
      courseScore: 100,
      conceptScore: 80,
      coursesCompleted: 1,
      coursesTotal: 1,
      conceptsCount: 1,
      climbPercent: 86,
      dependsOn: [],
      unlocks: [
        {
          path: '2.Areas/Learning/Skills/Distributed Consensus.md',
          title: 'Distributed Consensus',
          track: 'Systems',
          mastery: 57,
          level: 'proficient',
          targetLevel: 'advanced',
        },
      ],
      linkedCourses: [],
      linkedConcepts: [],
      linkedExpressions: [],
    },
  ],
  courses: [
    {
      path: '3.Resources/0.Raw/Courses/MIT Distributed Systems/index.md',
      title: 'MIT Distributed Systems',
      status: 'active',
      platform: 'MIT OCW',
      url: 'https://example.com/mit',
      targetPeriod: '2026-Q4',
      estimatedHours: 16,
      lessonCount: 2,
      lessonsComplete: 1,
      lessons: [
        {
          path: '3.Resources/0.Raw/Courses/MIT Distributed Systems/01-raft.md',
          title: 'Raft',
          status: 'done',
          completed: true,
          order: 1,
        },
        {
          path: '3.Resources/0.Raw/Courses/MIT Distributed Systems/02-paxos.md',
          title: 'Paxos',
          status: 'todo',
          completed: false,
          order: 2,
        },
      ],
      linkedSkills: [
        {
          path: '2.Areas/Learning/Skills/Distributed Consensus.md',
          title: 'Distributed Consensus',
          track: 'Systems',
          mastery: 57,
          level: 'proficient',
          targetLevel: 'advanced',
        },
      ],
      concepts: [
        {
          path: '3.Resources/Concepts/Leader Election.md',
          title: 'Leader Election',
          mastery: 'tier1_passed',
          completedSteps: 3,
          climbPercent: 43,
          nextStep: 'elaborate',
        },
      ],
      expressions: [
        {
          path: '2.Areas/Writing/Raft Deep Dive.md',
          title: 'Raft Deep Dive',
          kind: 'blog',
          status: 'draft',
        },
      ],
    },
    {
      path: '3.Resources/0.Raw/Courses/Angular Signals/index.md',
      title: 'Angular Signals',
      status: 'planned',
      platform: 'Frontend Masters',
      url: null,
      targetPeriod: '2026-11',
      estimatedHours: 8,
      lessonCount: 0,
      lessonsComplete: 0,
      lessons: [],
      linkedSkills: [],
      concepts: [],
      expressions: [],
    },
  ],
};

describe('LearningStore', () => {
  beforeAll(() => {
    initAngularTestEnv();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('loads data, topologically orders prerequisites before dependents, computes KPIs, and reloads on refreshCount', async () => {
    const refreshCount = signal(0);
    const getLearning = vi.fn(() => of(FIXTURE));

    TestBed.configureTestingModule({
      providers: [
        ...provideTestBase(),
        LearningStore,
        { provide: LearningApiService, useValue: { getLearning } },
        { provide: ShellStore, useValue: { refreshCount } },
      ],
    });

    const store = TestBed.inject(LearningStore);
    TestBed.flushEffects();
    await Promise.resolve();

    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
    expect(store.vaultName()).toBe('life');
    expect(store.skillsMasteredCount()).toBe(1);
    expect(store.averageMastery()).toBe(71);
    expect(store.activeCoursesCount()).toBe(1);
    expect(store.conceptsDistilledCount()).toBe(1);

    const groups = store.trackGroups();
    expect(groups).toHaveLength(1);
    expect(groups[0].skills.map((s) => s.title)).toEqual([
      'Networking',
      'Distributed Consensus',
    ]);

    expect(
      store
        .unlocksByPath()
        .get('2.Areas/Learning/Skills/Networking.md')
        ?.map((s) => s.title),
    ).toEqual(['Distributed Consensus']);

    store.setCourseStatusFilter('planned');
    expect(store.courseStatusGroups().map((g) => g.status)).toEqual([
      'planned',
    ]);
    store.clearFilters();
    expect(store.courseStatusGroups().map((g) => g.status)).toEqual([
      'active',
      'planned',
    ]);

    store.selectSkill('2.Areas/Learning/Skills/Networking.md');
    expect(store.selectedSkill()?.title).toBe('Networking');

    refreshCount.set(1);
    TestBed.flushEffects();
    await Promise.resolve();
    expect(getLearning).toHaveBeenCalledTimes(2);
  });

  it('captures API errors cleanly', async () => {
    const refreshCount = signal(0);
    TestBed.configureTestingModule({
      providers: [
        ...provideTestBase(),
        LearningStore,
        {
          provide: LearningApiService,
          useValue: {
            getLearning: () => throwError(() => new Error('Network error')),
          },
        },
        { provide: ShellStore, useValue: { refreshCount } },
      ],
    });

    const store = TestBed.inject(LearningStore);
    TestBed.flushEffects();
    await Promise.resolve();

    expect(store.loading()).toBe(false);
    expect(store.error()).toBe('Network error');
  });
});
