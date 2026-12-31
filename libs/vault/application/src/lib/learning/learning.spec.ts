import {
  type FrontmatterParser,
  noteFromContent,
  type SessionRecord,
  type VaultNote,
  VaultTree,
} from '@askesis/vault-domain';
import { setFrontmatter } from '../shared/frontmatter.js';
import { planUpsertAreaProfile, readAreaProfile } from './area-profile.js';
import { listCourses, planUpsertCourse } from './courses.js';
import { planIngestCourse } from './ingest-course.js';
import { buildLearningView } from './learning-view.js';
import { listSkills, planUpsertSkill } from './skills.js';

const parse: FrontmatterParser = (content) => {
  const end = content.indexOf('\n---', 4);
  if (!content.startsWith('---\n') || end < 0) return { data: {}, content };
  const data: Record<string, unknown> = {};
  const lines = content.slice(4, end).split('\n');
  let listKey: string | null = null;
  for (const line of lines) {
    if (!line.trim()) continue;
    const itemMatch = line.match(/^\s+-\s+(.*)$/);
    if (itemMatch && listKey) {
      const arr = (data[listKey] as string[]) ?? [];
      arr.push(itemMatch[1].replace(/^"|"$/g, ''));
      data[listKey] = arr;
      continue;
    }
    listKey = null;
    const m = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!m) continue;
    const key = m[1];
    const raw = m[2].trim();
    if (raw === '') {
      data[key] = [];
      listKey = key;
    } else if (raw === '[]') {
      data[key] = [];
    } else if (/^\d+(?:\.\d+)?$/.test(raw)) {
      data[key] = Number(raw);
    } else {
      data[key] = raw.replace(/^"|"$/g, '');
    }
  }
  return { data, content: content.slice(end + 4) };
};

function makeTree(files: Record<string, string>): {
  tree: VaultTree;
  notes: VaultNote[];
} {
  const entries = Object.entries(files).map(([path, text]) => ({
    path,
    kind: 'file' as const,
    text,
  }));
  const tree = new VaultTree(entries, parse);
  const notes = Object.entries(files)
    .filter(([p]) => p.endsWith('.md'))
    .map(([p, c]) => noteFromContent(p, c, parse));
  return { tree, notes };
}

describe('learning application use cases', () => {
  it('plans and reads area profiles', () => {
    const { tree, notes } = makeTree({});
    const plan = planUpsertAreaProfile(
      tree,
      notes,
      {
        area: 'Learning',
        weekly_capacity_hours: 6,
        focus_horizon: '2026-Q4',
        priorities: ['Distributed Systems'],
        preferred_platforms: ['Frontend Masters'],
        body: 'Prefer hands-on courses.',
      },
      '2026-10-01',
    );
    expect(plan.errors).toEqual([]);
    expect(plan.path).toBe('2.Areas/Learning/Profile.md');
    expect(plan.created).toEqual(['2.Areas/Learning/Profile.md']);

    const after = makeTree(plan.writes);
    const profile = readAreaProfile(after.notes, 'Learning');
    expect(profile?.weeklyCapacityHours).toBe(6);
    expect(profile?.preferredPlatforms).toEqual(['Frontend Masters']);
    expect(profile?.body).toContain('Prefer hands-on courses.');
  });

  it('validates skill prerequisites and computes derived mastery, unlocks, and lineage', () => {
    const files: Record<string, string> = {
      '2.Areas/Learning/Profile.md': [
        '---',
        'title: "Learning Profile"',
        'type: "area-profile"',
        'area: "Learning"',
        'weekly_capacity_hours: 5',
        '---',
        '# Learning Profile',
      ].join('\n'),
      '2.Areas/Learning/Skills/Networking.md': [
        '---',
        'title: "Networking"',
        'type: "skill"',
        'track: "Systems"',
        'target_level: "proficient"',
        'status: "active"',
        '---',
        '# Networking',
      ].join('\n'),
      '2.Areas/Learning/Skills/Distributed Consensus.md': [
        '---',
        'title: "Distributed Consensus"',
        'type: "skill"',
        'track: "Systems"',
        'target_level: "advanced"',
        'status: "active"',
        'depends_on:',
        '  - "2.Areas/Learning/Skills/Networking.md"',
        '---',
        '# Distributed Consensus',
      ].join('\n'),
      '3.Resources/0.Raw/Courses/MIT Distributed Systems/index.md': [
        '---',
        'title: "MIT Distributed Systems"',
        'type: "course"',
        'raw_role: "course-index"',
        'status: "active"',
        'platform: "MIT OCW"',
        'target_period: "2026-Q4"',
        'estimated_hours: 16',
        'skills:',
        '  - "2.Areas/Learning/Skills/Distributed Consensus.md"',
        '---',
        '# MIT Distributed Systems',
      ].join('\n'),
      '3.Resources/0.Raw/Courses/MIT Distributed Systems/01-raft.md': [
        '---',
        'title: "Raft"',
        'raw_role: "lesson"',
        'order: 1',
        'status: "done"',
        '---',
        '# Raft',
      ].join('\n'),
      '3.Resources/0.Raw/Courses/MIT Distributed Systems/02-paxos.md': [
        '---',
        'title: "Paxos"',
        'raw_role: "lesson"',
        'order: 2',
        'status: "todo"',
        '---',
        '# Paxos',
      ].join('\n'),
      '3.Resources/Concepts/Leader Election.md': [
        '---',
        'title: "Leader Election"',
        'type: "concept"',
        'askesis_id: "c-raft-1"',
        'from_notes:',
        '  - "3.Resources/0.Raw/Courses/MIT Distributed Systems/01-raft.md"',
        '---',
        '# Leader Election',
      ].join('\n'),
      '2.Areas/Writing/Raft Deep Dive.md': [
        '---',
        'title: "Raft Deep Dive"',
        'type: "expression"',
        'expression_kind: "blog"',
        'status: "draft"',
        'from_concepts:',
        '  - "3.Resources/Concepts/Leader Election.md"',
        '---',
        '# Raft Deep Dive',
      ].join('\n'),
    };
    const sessions: SessionRecord[] = [
      {
        version: 1,
        kind: 'spar',
        session_id: 's1',
        tier: 1,
        date: '2026-10-02',
        recorded_at: '2026-10-02T10:00:00.000Z',
        items: [
          {
            askesis_id: 'c-raft-1',
            note_path: '3.Resources/Concepts/Leader Election.md',
            title: 'Leader Election',
            challenge: 'Explain leader election',
            answer: 'Majority quorum vote per term.',
            verdict: 'pass',
            gaps: [],
            next_review: '2026-10-05',
          },
        ],
      },
    ];

    const { tree, notes } = makeTree(files);

    const badSkill = planUpsertSkill(
      tree,
      notes,
      { title: 'Broken', depends_on: ['2.Areas/Learning/Skills/Missing.md'] },
      '2026-10-01',
    );
    expect(badSkill.errors).toEqual([
      'depends_on: "2.Areas/Learning/Skills/Missing.md" is not an existing skill note',
    ]);

    const skills = listSkills(notes, sessions);
    const networking = skills.find((s) => s.title === 'Networking')!;
    const consensus = skills.find((s) => s.title === 'Distributed Consensus')!;

    expect(networking.unlocks.map((u) => u.title)).toEqual([
      'Distributed Consensus',
    ]);
    expect(consensus.dependsOn.map((d) => d.title)).toEqual(['Networking']);
    expect(consensus.coursesTotal).toBe(1);
    expect(consensus.conceptsCount).toBe(1);
    expect(consensus.courseScore).toBe(50);
    expect(consensus.conceptScore).toBe(60);
    expect(consensus.mastery).toBe(57);
    expect(consensus.level).toBe('proficient');
    expect(consensus.linkedExpressions.map((e) => e.title)).toEqual([
      'Raft Deep Dive',
    ]);

    const filteredCourses = listCourses(notes, sessions, {
      status: 'active',
      platform: 'MIT OCW',
      skill: 'Distributed Consensus',
    });
    expect(filteredCourses).toHaveLength(1);
    expect(filteredCourses[0].lessonCount).toBe(2);
    expect(filteredCourses[0].lessonsComplete).toBe(1);
    expect(filteredCourses[0].concepts.map((c) => c.title)).toEqual([
      'Leader Election',
    ]);
    expect(filteredCourses[0].expressions.map((e) => e.title)).toEqual([
      'Raft Deep Dive',
    ]);

    const view = buildLearningView(
      notes,
      sessions,
      new Date('2026-10-02T12:00:00.000Z'),
    );
    expect(view.profile?.area).toBe('Learning');
    expect(view.skills).toHaveLength(2);
    expect(view.courses).toHaveLength(1);
  });

  it('plans offline course transcript ingestion from inline content and local source files', () => {
    const { tree, notes } = makeTree({
      '2.Areas/Learning/Skills/Angular.md':
        '---\ntitle: "Angular"\ntype: "skill"\n---\n# Angular\n',
    });
    const plan = planIngestCourse(
      tree,
      notes,
      {
        course: 'Angular Signals',
        platform: 'Frontend Masters',
        skills: ['2.Areas/Learning/Skills/Angular.md'],
        lessons: [
          {
            title: 'Intro to Signals',
            source_path: '0.Inbox/01-intro.srt',
          },
          {
            title: 'Computed Values',
            content:
              'WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nComputed derives state.',
            format: 'vtt',
          },
        ],
      },
      '2026-10-01',
      {
        '0.Inbox/01-intro.srt':
          '1\n00:00:01,000 --> 00:00:03,000\nSignals track fine-grained reactivity.',
      },
    );
    expect(plan.errors).toEqual([]);
    expect(plan.coursePath).toBe(
      '3.Resources/0.Raw/Courses/Angular Signals/index.md',
    );
    expect(plan.lessonPaths).toEqual([
      '3.Resources/0.Raw/Courses/Angular Signals/01-intro-to-signals.md',
      '3.Resources/0.Raw/Courses/Angular Signals/02-computed-values.md',
    ]);
    expect(
      plan.writes[
        '3.Resources/0.Raw/Courses/Angular Signals/01-intro-to-signals.md'
      ],
    ).toContain('Signals track fine-grained reactivity.');
    expect(
      plan.writes[
        '3.Resources/0.Raw/Courses/Angular Signals/02-computed-values.md'
      ],
    ).toContain('Computed derives state.');

    const upsertPlan = planUpsertCourse(
      tree,
      notes,
      {
        title: 'Angular Signals',
        status: 'planned',
        platform: 'Frontend Masters',
        skills: ['2.Areas/Learning/Skills/Angular.md'],
      },
      '2026-10-01',
    );
    expect(upsertPlan.errors).toEqual([]);
    expect(upsertPlan.path).toBe(
      '3.Resources/0.Raw/Courses/Angular Signals/index.md',
    );
  });

  it('allows setFrontmatter on area-profile, skill, course-index, and lesson notes with their own status sets', () => {
    const { tree, notes } = makeTree({
      '2.Areas/Learning/Profile.md':
        '---\ntype: area-profile\narea: Learning\n---\n# Learning Profile\n',
      '2.Areas/Learning/Skills/Raft.md':
        '---\ntype: skill\nstatus: active\n---\n# Raft\n',
      '2.Areas/Learning/Courses/MIT/index.md':
        '---\ntype: course\nraw_role: course-index\nstatus: planned\n---\n# MIT\n',
      '2.Areas/Learning/Courses/MIT/01-raft.md':
        '---\nraw_role: lesson\nstatus: todo\n---\n# Raft\n',
    });

    const pRes = setFrontmatter(tree, notes, '2.Areas/Learning/Profile.md', {
      status: 'custom',
    });
    expect(pRes.errors).toEqual([]);

    const sOk = setFrontmatter(tree, notes, '2.Areas/Learning/Skills/Raft.md', {
      status: 'achieved',
    });
    expect(sOk.errors).toEqual([]);
    const sBad = setFrontmatter(
      tree,
      notes,
      '2.Areas/Learning/Skills/Raft.md',
      { status: 'todo' },
    );
    expect(sBad.errors).toEqual([
      'status "todo" is not one of planned, active, paused, achieved',
    ]);

    const cOk = setFrontmatter(
      tree,
      notes,
      '2.Areas/Learning/Courses/MIT/index.md',
      { status: 'paused' },
    );
    expect(cOk.errors).toEqual([]);

    const lOk = setFrontmatter(
      tree,
      notes,
      '2.Areas/Learning/Courses/MIT/01-raft.md',
      { status: 'completed' },
    );
    expect(lOk.errors).toEqual([]);
  });

  it('links concepts grounded via source_passages to their course and skill mastery', () => {
    const { notes } = makeTree({
      '2.Areas/Learning/Skills/Distributed Systems.md': [
        '---',
        'title: Distributed Systems',
        'type: skill',
        'track: Systems',
        'target_level: advanced',
        'status: active',
        '---',
      ].join('\n'),
      '3.Resources/0.Raw/Courses/MIT 6.824/index.md': [
        '---',
        'title: MIT 6.824',
        'raw_role: course-index',
        'status: active',
        'skills:',
        '  - "2.Areas/Learning/Skills/Distributed Systems.md"',
        '---',
      ].join('\n'),
      '3.Resources/0.Raw/Courses/MIT 6.824/01-raft.md': [
        '---',
        'title: Raft Consensus',
        'raw_role: lesson',
        'course: "[[3.Resources/0.Raw/Courses/MIT 6.824/index.md]]"',
        'order: 1',
        'status: done',
        '---',
        '',
        'Raft splits consensus into leader election and log replication.',
      ].join('\n'),
      '3.Resources/Concepts/Raft.md': [
        '---',
        'title: Raft',
        'type: concept',
        'core_assertions:',
        '  - Raft separates leader election from log replication',
        '---',
      ].join('\n'),
    });
    const raftConcept = notes.find(
      (n) => n.path === '3.Resources/Concepts/Raft.md',
    )!;
    raftConcept.frontmatter.source_passages = [
      {
        quote:
          'Raft splits consensus into leader election and log replication.',
        note: '3.Resources/0.Raw/Courses/MIT 6.824/01-raft.md',
      },
    ];

    const courses = listCourses(notes, []);
    expect(courses).toHaveLength(1);
    expect(courses[0].concepts.map((c) => c.path)).toEqual([
      '3.Resources/Concepts/Raft.md',
    ]);

    const skills = listSkills(notes, []);
    expect(skills).toHaveLength(1);
    expect(skills[0].conceptsCount).toBe(1);
    expect(skills[0].linkedConcepts.map((c) => c.path)).toEqual([
      '3.Resources/Concepts/Raft.md',
    ]);
  });

  it('rejects course folder outside 3.Resources/0.Raw/Courses or with dotfile segments', () => {
    const { tree, notes } = makeTree({});

    for (const badFolder of [
      'Askesis/Evil',
      '.obsidian/plugins/course',
      '3.Resources/0.Raw/Courses/.hidden',
      '1.Projects/Sneaky',
      '../outside',
    ]) {
      const upsertPlan = planUpsertCourse(
        tree,
        notes,
        { title: 'Bad Course', folder: badFolder },
        '2026-12-30',
      );
      expect(upsertPlan.errors.length).toBeGreaterThan(0);

      const ingestPlan = planIngestCourse(
        tree,
        notes,
        {
          course: 'Bad Course',
          folder: badFolder,
          lessons: [{ title: 'L1', content: 'Hello' }],
        },
        '2026-12-30',
      );
      expect(ingestPlan.errors.length).toBeGreaterThan(0);
    }
  });

  it('allows setFrontmatter completion updates on course lessons while keeping raw books and non-allowed keys blocked', () => {
    const lessonPath =
      '3.Resources/0.Raw/Courses/10xDevs 4/0-prework/01-intro.md';
    const bookPath = '3.Resources/0.Raw/Books/BASB/chapters/01.md';
    const { tree, notes } = makeTree({
      '3.Resources/0.Raw/Courses/10xDevs 4/index.md': [
        '---',
        'type: course',
        'raw_role: course-index',
        'status: active',
        '---',
        '',
        '# 10xDevs 4',
      ].join('\n'),
      [lessonPath]: [
        '---',
        'title: Intro',
        'course: 10xdevs-4',
        '---',
        '',
        'Lesson transcript body.',
      ].join('\n'),
      [bookPath]: ['---', 'raw_role: chapter', '---', '', 'Chapter text.'].join(
        '\n',
      ),
    });

    const ok = setFrontmatter(tree, notes, lessonPath, { status: 'done' });
    expect(ok.errors).toEqual([]);
    expect(ok.writes[lessonPath]).toContain('status: done');

    const badStatus = setFrontmatter(tree, notes, lessonPath, {
      status: 'bogus',
    });
    expect(badStatus.errors.length).toBeGreaterThan(0);

    const badKey = setFrontmatter(tree, notes, lessonPath, {
      title: 'Tampered',
    });
    expect(badKey.errors.length).toBeGreaterThan(0);

    const bookDenied = setFrontmatter(tree, notes, bookPath, {
      status: 'done',
    });
    expect(bookDenied.errors.length).toBeGreaterThan(0);
  });
});
