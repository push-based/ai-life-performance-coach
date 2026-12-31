import type { FrontmatterParser } from '../note/md.js';
import { checkNoteWrite, taskLineProblems } from './write-checks.js';

const parse: FrontmatterParser = (content) => {
  const end = content.indexOf('\n---', 4);
  const data: Record<string, unknown> = {};
  for (const line of content.slice(4, end).split('\n').filter(Boolean)) {
    const m = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!m) throw new Error(`bad yaml: ${line}`);
    data[m[1]] = m[2];
  }
  return { data, content: content.slice(end + 4) };
};

describe('taskLineProblems', () => {
  it('accepts a well-formed task', () => {
    expect(
      taskLineProblems('- [ ] Book the venue #M ⏳ 2026-12-07 ⏫'),
    ).toEqual([]);
    expect(
      taskLineProblems(
        '- [x] Pasta drawer [[Home]] #S ⏳ 2026-11-01 ✅ 2026-11-01 ^pasta',
      ),
    ).toEqual([]);
    expect(
      taskLineProblems(
        '- [ ] Clean the bathroom #M 🔁 every week on Saturday ⏳ 2026-12-12',
      ),
    ).toEqual([]);
  });

  it('flags a task without text', () => {
    expect(taskLineProblems('- [ ] #S ⏳ 2026-12-07')).toEqual(['has no text']);
  });

  it('flags dates that are not real days', () => {
    expect(taskLineProblems('- [ ] Call Jane ⏳ 2026-13-40')).toEqual([
      'has a scheduled date "2026-13-40" that is not a real YYYY-MM-DD day',
    ]);
    expect(taskLineProblems('- [ ] Call Jane 📅 tomorrow')).toEqual([
      'has a due date "tomorrow" that is not a real YYYY-MM-DD day',
    ]);
    expect(taskLineProblems('- [ ] Call Jane ⏳ 2026-02-30')).toEqual([
      'has a scheduled date "2026-02-30" that is not a real YYYY-MM-DD day',
    ]);
  });

  it('flags repeated signifiers, priorities and sizes', () => {
    expect(
      taskLineProblems('- [ ] Call Jane ⏳ 2026-12-07 ⏳ 2026-12-08'),
    ).toEqual(['has ⏳ more than once']);
    expect(taskLineProblems('- [ ] Call Jane ⏫ 🔽')).toEqual([
      'has more than one priority',
    ]);
    expect(taskLineProblems('- [ ] Call Jane #S #L')).toEqual([
      'has more than one size',
    ]);
  });

  it('ignores lines that are not tasks', () => {
    expect(taskLineProblems('Just prose ⏳ nonsense')).toEqual([]);
    expect(taskLineProblems('- Long walk 🔁 every day')).toEqual([]);
  });
});

describe('checkNoteWrite', () => {
  const project = '1.Projects/Meetup/Meetup.md';

  it('accepts a correct new task', () => {
    const before = '# Meetup\n\n- [ ] Book the venue #M ⏳ 2026-12-07\n';
    const after = `${before}- [ ] Buy name badges #S ⏳ 2026-12-10\n`;
    expect(checkNoteWrite(project, before, after, parse)).toEqual([]);
  });

  it('checks only the lines the write adds or changes', () => {
    const before = '# Meetup\n\n- [ ] Old broken ⏳ someday\n';
    const after = `${before}- [ ] Buy name badges #S ⏳ 2026-12-10\n`;
    expect(checkNoteWrite(project, before, after, parse)).toEqual([]);
    const worse = `${before}- [ ] Buy name badges ⏳ 2026-12-99\n`;
    expect(checkNoteWrite(project, before, worse, parse)).toEqual([
      `${project} line 4: the task has a scheduled date "2026-12-99" that is not a real YYYY-MM-DD day`,
    ]);
  });

  it('checks every task line of a new note', () => {
    expect(
      checkNoteWrite('0.Inbox/List.md', null, '- [ ] #S\n', parse),
    ).toEqual(['0.Inbox/List.md line 1: the task has no text']);
  });

  it('requires a new goal in a plan to link its owner before the parent', () => {
    const week = 'Plans/Weekly/2026-W50.md';
    const before = '# 2026-W50\n\n## Goals\n\n## This week\n';
    const good = before.replace(
      '## Goals\n',
      '## Goals\n\n- [ ] Both speakers confirmed [[Talks]] ↑ [[2026-12#^meetup-delivered]] ^both\n',
    );
    expect(checkNoteWrite(week, before, good, parse)).toEqual([]);
    const bad = before.replace(
      '## Goals\n',
      '## Goals\n\n- [ ] Both speakers confirmed ↑ [[2026-12#^meetup-delivered]]\n',
    );
    expect(checkNoteWrite(week, before, bad, parse)).toEqual([
      `${week} line 5: the goal links no project, workstream or area before its ↑ parent`,
    ]);
  });

  it('does not apply the goal rule to day plans or other sections', () => {
    const day = 'Plans/Daily/2026/12-December/2026-12-07.md';
    expect(
      checkNoteWrite(
        day,
        '## Ad-hoc\n',
        '## Ad-hoc\n- [ ] Call the venue\n',
        parse,
      ),
    ).toEqual([]);
    const week = 'Plans/Weekly/2026-W50.md';
    expect(
      checkNoteWrite(
        week,
        '## Ad-hoc\n',
        '## Ad-hoc\n- [ ] Call the venue\n',
        parse,
      ),
    ).toEqual([]);
  });

  it('checks frontmatter only when the write changes it', () => {
    const before = '---\nstatus: whatever\n---\n# Meetup\n';
    const body = `${before}- [ ] Buy name badges #S\n`;
    expect(checkNoteWrite(project, before, body, parse)).toEqual([]);
    const bad = '---\nstatus: paused\ndeadline: 2026-02-30\n---\n# Meetup\n';
    expect(checkNoteWrite(project, before, bad, parse)).toEqual([
      `${project}: its status "paused" is not one of todo, in-progress, blocked, done`,
      `${project}: its deadline "2026-02-30" is not a real YYYY-MM-DD day`,
    ]);
  });

  it('uses the workstream statuses for workstream notes', () => {
    const ws = '1.Projects/Meetup/Workstreams/Talks.md';
    expect(
      checkNoteWrite(ws, null, '---\nstatus: finished\n---\n# Talks\n', parse),
    ).toEqual([]);
    expect(
      checkNoteWrite(ws, null, '---\nstatus: blocked\n---\n# Talks\n', parse),
    ).toEqual([
      `${ws}: its status "blocked" is not one of draft, ready, in-progress, finished, migrated`,
    ]);
  });

  it('flags frontmatter that does not parse', () => {
    expect(
      checkNoteWrite(project, null, '---\n: nope\n---\n# Meetup\n', parse),
    ).toEqual([`${project}: its frontmatter does not parse`]);
  });

  it('uses expression and slide statuses before area/project path statuses', () => {
    const pres = '2.Areas/Public Speaking/Talk/index.md';
    expect(
      checkNoteWrite(
        pres,
        null,
        '---\ntype: expression\nexpression_kind: presentation\nstatus: draft\n---\n# Talk\n',
        parse,
      ),
    ).toEqual([]);
    expect(
      checkNoteWrite(
        pres,
        null,
        '---\ntype: expression\nexpression_kind: presentation\nstatus: todo\n---\n# Talk\n',
        parse,
      ),
    ).toEqual([`${pres}: its status "todo" is not one of draft, published`]);

    const slide = '2.Areas/Public Speaking/Talk/01-hook.md';
    expect(
      checkNoteWrite(
        slide,
        null,
        '---\ntype: slide\nstatus: idea\n---\n# Hook\n\n## Personal Note\n',
        parse,
      ),
    ).toEqual([]);
    expect(
      checkNoteWrite(
        slide,
        null,
        '---\ntype: slide\nstatus: todo\n---\n# Hook\n\n## Personal Note\n',
        parse,
      ),
    ).toEqual([
      `${slide}: its status "todo" is not one of idea, prompted, ready`,
    ]);
  });

  it('enforces slide personal-note gate on both frontmatter and body-only writes', () => {
    const slide = '2.Areas/Public Speaking/Talk/01-hook.md';
    const promptedValid =
      '---\ntype: slide\nstatus: prompted\n---\n# Hook\n\n## Personal Note\n\nMy core point.\n';
    const bodyCleared =
      '---\ntype: slide\nstatus: prompted\n---\n# Hook\n\n## Personal Note\n\n';
    expect(checkNoteWrite(slide, promptedValid, bodyCleared, parse)).toEqual([
      `${slide}: slides require a non-empty ## Personal Note before setting status to prompted/ready or writing a ## Slide Prompt`,
    ]);

    const ideaWithoutNote =
      '---\ntype: slide\nstatus: idea\n---\n# Hook\n\n## Personal Note\n\n';
    const addedPromptOnly = `${ideaWithoutNote}## Slide Prompt\n\nDraw a box.\n`;
    expect(
      checkNoteWrite(slide, ideaWithoutNote, addedPromptOnly, parse),
    ).toEqual([
      `${slide}: slides require a non-empty ## Personal Note before setting status to prompted/ready or writing a ## Slide Prompt`,
    ]);
  });

  it('uses area-profile, skill, course, and lesson statuses before area/project path statuses', () => {
    const profile = '2.Areas/Learning/Profile.md';
    expect(
      checkNoteWrite(
        profile,
        null,
        '---\ntype: area-profile\narea: Learning\nstatus: custom\n---\n# Learning Profile\n',
        parse,
      ),
    ).toEqual([]);

    const skill = '2.Areas/Learning/Skills/Raft.md';
    expect(
      checkNoteWrite(
        skill,
        null,
        '---\ntype: skill\nstatus: achieved\n---\n# Raft\n',
        parse,
      ),
    ).toEqual([]);
    expect(
      checkNoteWrite(
        skill,
        null,
        '---\ntype: skill\nstatus: todo\n---\n# Raft\n',
        parse,
      ),
    ).toEqual([
      `${skill}: its status "todo" is not one of planned, active, paused, achieved`,
    ]);

    const course = '3.Resources/0.Raw/Courses/MIT/index.md';
    expect(
      checkNoteWrite(
        course,
        null,
        '---\ntype: course\nraw_role: course-index\nstatus: paused\n---\n# MIT\n',
        parse,
      ),
    ).toEqual([]);
    expect(
      checkNoteWrite(
        course,
        null,
        '---\ntype: course\nstatus: done\n---\n# MIT\n',
        parse,
      ),
    ).toEqual([
      `${course}: its status "done" is not one of planned, active, completed, paused`,
    ]);

    const lesson = '3.Resources/0.Raw/Courses/MIT/01-intro.md';
    expect(
      checkNoteWrite(
        lesson,
        null,
        '---\nraw_role: lesson\nstatus: finished\n---\n# Intro\n',
        parse,
      ),
    ).toEqual([]);
    expect(
      checkNoteWrite(
        lesson,
        null,
        '---\nraw_role: lesson\nstatus: paused\n---\n# Intro\n',
        parse,
      ),
    ).toEqual([
      `${lesson}: its status "paused" is not one of todo, in-progress, done, completed, finished`,
    ]);

    const reading = '2.Areas/Reading/Library/Dune.md';
    expect(
      checkNoteWrite(
        reading,
        null,
        '---\ntype: reading\nstatus: reading\n---\n# Dune\n',
        parse,
      ),
    ).toEqual([]);
    expect(
      checkNoteWrite(
        reading,
        null,
        '---\ntype: reading\nstatus: todo\n---\n# Dune\n',
        parse,
      ),
    ).toEqual([
      `${reading}: its status "todo" is not one of planned, reading, read, paused, dropped`,
    ]);
  });
});
