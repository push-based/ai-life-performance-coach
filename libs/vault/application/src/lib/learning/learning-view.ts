import type { SessionRecord, VaultNote } from '@askesis/vault-domain';
import { readAreaProfile } from './area-profile.js';
import { listCourses } from './courses.js';
import type { LearningSkillRef, LearningView } from './learning-types.js';
import { listSkills } from './skills.js';

export function buildLearningView(
  notes: VaultNote[],
  sessions: SessionRecord[],
  now: Date = new Date(),
): LearningView {
  const profile = readAreaProfile(notes, 'Learning');
  const skills = listSkills(notes, sessions);
  const skillRefs = new Map<string, LearningSkillRef>(
    skills.map((s) => [
      s.path,
      {
        path: s.path,
        title: s.title,
        track: s.track,
        mastery: s.mastery,
        level: s.level,
        targetLevel: s.targetLevel,
      },
    ]),
  );
  const courses = listCourses(notes, sessions, {}, skillRefs);
  return {
    generatedAt: now.toISOString(),
    profile,
    skills,
    courses,
  };
}
