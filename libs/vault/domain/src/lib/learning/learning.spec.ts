import {
  areaProfileOf,
  areaProfilePath,
  courseMetaOf,
  deriveSkillMastery,
  isCourseStatus,
  isLessonStatus,
  isSkillLevel,
  isSkillStatus,
  renderAreaProfile,
  renderSkill,
  skillOf,
} from './learning.js';

describe('learning type guards', () => {
  it('validates course, lesson, skill level, and skill status values', () => {
    expect(isCourseStatus('active')).toBe(true);
    expect(isCourseStatus('paused')).toBe(true);
    expect(isCourseStatus('archived')).toBe(false);

    expect(isLessonStatus('done')).toBe(true);
    expect(isLessonStatus('finished')).toBe(true);
    expect(isLessonStatus('draft')).toBe(false);

    expect(isSkillLevel('awareness')).toBe(true);
    expect(isSkillLevel('mastery')).toBe(true);
    expect(isSkillLevel('unstarted')).toBe(false);

    expect(isSkillStatus('planned')).toBe(true);
    expect(isSkillStatus('achieved')).toBe(true);
    expect(isSkillStatus('todo')).toBe(false);
  });
});

describe('areaProfileOf', () => {
  it('returns null for non-profile notes', () => {
    expect(areaProfileOf({ frontmatter: { type: 'concept' } })).toBeNull();
  });

  it('parses valid area profile frontmatter', () => {
    const parsed = areaProfileOf({
      frontmatter: {
        type: 'area-profile',
        area: 'Learning',
        weekly_capacity_hours: 6,
        focus_horizon: '2026-Q4',
        priorities: ['Distributed Systems', 'Angular'],
        preferences: ['Hands-on labs'],
        preferred_platforms: ['Frontend Masters', 'Coursera'],
        updated: '2026-10-01',
      },
    });
    expect(parsed).toEqual({
      fields: {
        area: 'Learning',
        weeklyCapacityHours: 6,
        focusHorizon: '2026-Q4',
        priorities: ['Distributed Systems', 'Angular'],
        preferences: ['Hands-on labs'],
        preferredPlatforms: ['Frontend Masters', 'Coursera'],
        updated: '2026-10-01',
      },
      problems: [],
    });
    expect(areaProfilePath('Learning')).toBe('2.Areas/Learning/Profile.md');
  });

  it('reports problems for invalid types', () => {
    const parsed = areaProfileOf({
      frontmatter: {
        type: 'area-profile',
        weekly_capacity_hours: -2,
        priorities: [123],
      },
    });
    expect(parsed?.problems).toEqual([
      'weekly_capacity_hours must be a non-negative number',
      'priorities must be a list of strings',
    ]);
  });
});

describe('skillOf', () => {
  it('returns null for non-skill notes', () => {
    expect(skillOf({ frontmatter: { type: 'course' } })).toBeNull();
  });

  it('parses valid skill frontmatter with defaults', () => {
    const parsed = skillOf({
      frontmatter: {
        type: 'skill',
        track: 'Systems',
        target_level: 'advanced',
        status: 'active',
        depends_on: ['2.Areas/Learning/Skills/Networking.md'],
      },
    });
    expect(parsed).toEqual({
      fields: {
        track: 'Systems',
        targetLevel: 'advanced',
        status: 'active',
        dependsOn: ['2.Areas/Learning/Skills/Networking.md'],
      },
      problems: [],
    });

    const defaults = skillOf({ frontmatter: { type: 'skill' } });
    expect(defaults?.fields).toEqual({
      track: 'General',
      targetLevel: 'proficient',
      status: 'active',
      dependsOn: [],
    });
  });

  it('reports invalid target_level and status', () => {
    const parsed = skillOf({
      frontmatter: {
        type: 'skill',
        target_level: 'expert',
        status: 'todo',
      },
    });
    expect(parsed?.problems).toHaveLength(2);
  });
});

describe('courseMetaOf', () => {
  it('parses course metadata for both type: course and raw_role: course-index', () => {
    const a = courseMetaOf({
      frontmatter: {
        type: 'course',
        status: 'active',
        platform: 'Frontend Masters',
        url: 'https://example.com/course',
        target_period: '2026-Q4',
        estimated_hours: 12,
        skills: ['2.Areas/Learning/Skills/Angular Signals.md'],
      },
    });
    expect(a).toEqual({
      fields: {
        status: 'active',
        platform: 'Frontend Masters',
        url: 'https://example.com/course',
        targetPeriod: '2026-Q4',
        estimatedHours: 12,
        skills: ['2.Areas/Learning/Skills/Angular Signals.md'],
      },
      problems: [],
    });

    const b = courseMetaOf({
      frontmatter: {
        raw_role: 'course-index',
      },
    });
    expect(b?.fields.status).toBe('planned');
    expect(b?.problems).toEqual([]);
  });
});

describe('deriveSkillMastery', () => {
  it('returns unstarted when there are no courses and no concepts', () => {
    expect(deriveSkillMastery({ courses: [], concepts: [] })).toEqual({
      score: 0,
      level: 'unstarted',
      courseScore: 0,
      conceptScore: 0,
      coursesCompleted: 0,
      coursesTotal: 0,
      conceptsCount: 0,
      climbPercent: 0,
    });
  });

  it('caps courses-only mastery at 50', () => {
    const res = deriveSkillMastery({
      courses: [
        { status: 'completed', lessonCount: 10, lessonsComplete: 10 },
        { status: 'completed', lessonCount: 0, lessonsComplete: 0 },
      ],
      concepts: [],
    });
    expect(res.courseScore).toBe(100);
    expect(res.score).toBe(50);
    expect(res.level).toBe('proficient');
    expect(res.coursesCompleted).toBe(2);
    expect(res.coursesTotal).toBe(2);
  });

  it('computes concepts-only mastery using max(completedSteps/7, masteryFloor)', () => {
    const res = deriveSkillMastery({
      courses: [],
      concepts: [
        { completedSteps: 7, mastery: 'tier2_passed' },
        { completedSteps: 2, mastery: 'tier1_passed' },
      ],
    });
    expect(res.conceptScore).toBe(80);
    expect(res.score).toBe(80);
    expect(res.level).toBe('advanced');
    expect(res.climbPercent).toBe(64);
  });

  it('blends 35% courses and 65% concepts when both exist', () => {
    const res = deriveSkillMastery({
      courses: [
        { status: 'active', lessonCount: 4, lessonsComplete: 2 },
        { status: 'planned', lessonCount: 0, lessonsComplete: 0 },
      ],
      concepts: [{ completedSteps: 7, mastery: 'tier2_passed' }],
    });
    expect(res.courseScore).toBe(25);
    expect(res.conceptScore).toBe(100);
    expect(res.score).toBe(74);
    expect(res.level).toBe('proficient');
  });

  it('maps mastery score bands accurately', () => {
    expect(
      deriveSkillMastery({
        courses: [{ status: 'active', lessonCount: 10, lessonsComplete: 2 }],
        concepts: [],
      }).level,
    ).toBe('awareness');
    expect(
      deriveSkillMastery({
        courses: [],
        concepts: [{ completedSteps: 2, mastery: 'attempted' }],
      }).level,
    ).toBe('foundational');
    expect(
      deriveSkillMastery({
        courses: [],
        concepts: [{ completedSteps: 7, mastery: 'tier2_passed' }],
      }).level,
    ).toBe('mastery');
  });
});

describe('render helpers', () => {
  it('renders area profile and skill markdown', () => {
    const profile = renderAreaProfile(
      {
        area: 'Learning',
        weekly_capacity_hours: 6,
        focus_horizon: '2026-Q4',
        priorities: ['Systems'],
        preferred_platforms: ['Frontend Masters'],
        body: 'Focus on fundamentals.',
      },
      '2026-10-01',
    );
    expect(profile).toContain('type: "area-profile"');
    expect(profile).toContain('weekly_capacity_hours: 6');
    expect(profile).toContain('# Learning Profile');

    const skill = renderSkill(
      {
        title: 'Distributed Consensus',
        track: 'Systems',
        target_level: 'advanced',
        depends_on: ['2.Areas/Learning/Skills/Networking.md'],
      },
      '2026-10-01',
    );
    expect(skill).toContain('type: "skill"');
    expect(skill).toContain('target_level: "advanced"');
    expect(skill).toContain('# Distributed Consensus');
  });
});
