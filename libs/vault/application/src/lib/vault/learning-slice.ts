import { ASKESIS_ROOT } from '@askesis/vault-domain';
import { localDate } from '../climb/record-types.js';
import {
  planUpsertAreaProfile,
  readAreaProfile,
} from '../learning/area-profile.js';
import { listCourses, planUpsertCourse } from '../learning/courses.js';
import { planIngestCourse } from '../learning/ingest-course.js';
import { buildLearningView } from '../learning/learning-view.js';
import { listSkills, planUpsertSkill } from '../learning/skills.js';
import { scanVault } from '../notes/scan.js';
import { loadSessions } from '../notes/sessions.js';
import { applyNoteWrites, vaultPathOf, type VaultRuntime } from './helpers.js';
import type { Vault } from './types.js';

const TRANSCRIPT_FILE = /\.(srt|vtt|txt|md)$/i;

function transcriptPathOf(path: string): string | null {
  const rel = vaultPathOf(path);
  if (
    !TRANSCRIPT_FILE.test(rel) ||
    rel.startsWith('..') ||
    /^[A-Za-z]:/.test(rel)
  ) {
    return null;
  }
  const parts = rel.split('/');
  if (parts.some((p) => p.startsWith('.')) || parts[0] === ASKESIS_ROOT) {
    return null;
  }
  return rel;
}

export function createLearningSlice(
  rt: VaultRuntime,
): Pick<
  Vault,
  | 'getAreaProfile'
  | 'upsertAreaProfile'
  | 'listSkills'
  | 'upsertSkill'
  | 'listCourses'
  | 'upsertCourse'
  | 'ingestCourse'
  | 'learningView'
> {
  const { store, frontmatter: parse } = rt.deps;

  return {
    getAreaProfile: async (area = 'Learning') =>
      readAreaProfile(await scanVault(store, parse), area),
    upsertAreaProfile: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        planUpsertAreaProfile(
          ...(await rt.snapshot()),
          input,
          localDate(rt.now()),
        ),
        execute,
        versions,
      ),
    listSkills: async () =>
      listSkills(
        await scanVault(store, parse),
        (await loadSessions(store)).sessions,
      ),
    upsertSkill: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        planUpsertSkill(...(await rt.snapshot()), input, localDate(rt.now())),
        execute,
        versions,
      ),
    listCourses: async (filter) => {
      const notes = await scanVault(store, parse);
      const { sessions } = await loadSessions(store);
      const skills = listSkills(notes, sessions);
      const skillRefs = new Map(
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
      return listCourses(notes, sessions, filter, skillRefs);
    },
    upsertCourse: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        planUpsertCourse(...(await rt.snapshot()), input, localDate(rt.now())),
        execute,
        versions,
      ),
    ingestCourse: async (input, execute, versions) => {
      const sourceTexts: Record<string, string> = {};
      for (const lesson of input.lessons ?? []) {
        if (!lesson.source_path) continue;
        const rel = transcriptPathOf(lesson.source_path);
        if (!rel) continue;
        if (await store.exists(rel)) {
          sourceTexts[lesson.source_path] = await store.readText(rel);
        }
      }
      return applyNoteWrites(
        rt.deps,
        planIngestCourse(
          ...(await rt.snapshot()),
          input,
          localDate(rt.now()),
          sourceTexts,
        ),
        execute,
        versions,
      );
    },
    learningView: async () =>
      buildLearningView(
        await scanVault(store, parse),
        (await loadSessions(store)).sessions,
        rt.now(),
      ),
  };
}
