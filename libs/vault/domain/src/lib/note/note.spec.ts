import type { FrontmatterParser } from './md.js';
import { noteFromContent } from './note.js';

const parse: FrontmatterParser = (content) => {
  const end = content.indexOf('\n---', 4);
  if (!content.startsWith('---\n') || end < 0) return { data: {}, content };
  const data: Record<string, unknown> = {};
  for (const line of content.slice(4, end).split('\n').filter(Boolean)) {
    const m = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (m) data[m[1]] = m[2].replace(/^"|"$/g, '');
  }
  return { data, content: content.slice(end + 4) };
};

describe('noteFromContent learning classifications', () => {
  it('excludes area-profile and skill notes from raw, rawRole, concept, expression, and slide', () => {
    const profile = noteFromContent(
      '3.Resources/0.Raw/Profile.md',
      '---\ntype: area-profile\nraw_role: course-index\narea: Learning\n---\n# Learning Profile\n',
      parse,
    );
    expect(profile.areaProfile).toBe(true);
    expect(profile.skill).toBe(false);
    expect(profile.raw).toBe(false);
    expect(profile.rawRole).toBeNull();
    expect(profile.concept).toBe(false);
    expect(profile.expression).toBe(false);
    expect(profile.slide).toBe(false);

    const skill = noteFromContent(
      '3.Resources/0.Raw/Skills/Raft.md',
      '---\ntype: skill\nraw_role: lesson\ntrack: Systems\n---\n# Raft\n',
      parse,
    );
    expect(skill.skill).toBe(true);
    expect(skill.areaProfile).toBe(false);
    expect(skill.raw).toBe(false);
    expect(skill.rawRole).toBeNull();
    expect(skill.concept).toBe(false);
    expect(skill.readingItem).toBe(false);

    const reading = noteFromContent(
      '3.Resources/0.Raw/Books/DDIA.md',
      '---\ntype: reading\nraw_role: index\ntrack: growth\n---\n# DDIA\n',
      parse,
    );
    expect(reading.readingItem).toBe(true);
    expect(reading.areaProfile).toBe(false);
    expect(reading.skill).toBe(false);
    expect(reading.raw).toBe(false);
    expect(reading.rawRole).toBeNull();
    expect(reading.concept).toBe(false);
    expect(reading.expression).toBe(false);
    expect(reading.slide).toBe(false);
  });

  it('populates course metadata fields on course-index notes', () => {
    const course = noteFromContent(
      '3.Resources/0.Raw/Courses/Distributed Systems/index.md',
      '---\ntype: course\nraw_role: course-index\nstatus: active\nplatform: MIT OCW\nurl: https://example.com\ntarget_period: 2026-Q4\nestimated_hours: 20\n---\n# Distributed Systems\n',
      parse,
    );
    expect(course.rawRole).toBe('course-index');
    expect(course.raw).toBe(true);
    expect(course.courseStatus).toBe('active');
    expect(course.coursePlatform).toBe('MIT OCW');
    expect(course.courseUrl).toBe('https://example.com');
    expect(course.courseTargetPeriod).toBe('2026-Q4');
    expect(course.courseEstimatedHours).toBe(20);
  });
});
