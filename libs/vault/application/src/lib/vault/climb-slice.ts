import { posix } from '@askesis/util-path';
import {
  addDays,
  conceptBook,
  conceptOf,
  groupOf,
  interleave,
  isConceptNote,
  queueKey,
  READING_NOTES_TYPE,
  STRUCTURE_TYPE,
  tier2Payload,
  topicOf,
} from '@askesis/vault-domain';
import {
  climbs,
  climbView,
  planSketch,
  rebuildClimbs,
  revealStructure,
  SKETCHES_FOLDER,
} from '../climb/climb-view.js';
import { extendConcept } from '../climb/extend-concept.js';
import { saveGuideline } from '../climb/guideline.js';
import { addReadingNotes } from '../climb/reading-notes.js';
import { executeSession, planSession } from '../climb/record-session.js';
import { localDate } from '../climb/record-types.js';
import { listTopics, writeStructure } from '../climb/structure-writes.js';
import { scanVault } from '../notes/scan.js';
import { loadSessions } from '../notes/sessions.js';
import { applyNoteWrites, type VaultRuntime } from './helpers.js';
import type { NoteWithHistory, Vault } from './types.js';

export function createClimbSlice(
  rt: VaultRuntime,
): Pick<
  Vault,
  | 'notesWithHistory'
  | 'sessions'
  | 'recordSession'
  | 'dueForReview'
  | 'tier2Payload'
  | 'climb'
  | 'rebuildClimb'
  | 'addReadingNotes'
  | 'writeStructure'
  | 'saveGuideline'
  | 'extendConcept'
  | 'listTopics'
  | 'climbView'
  | 'revealStructure'
  | 'saveSketch'
  | 'sketch'
> {
  const { store, frontmatter: parse } = rt.deps;

  return {
    async notesWithHistory() {
      const { notes, invalidSessions } = await rt.notesWithHistory();
      return { notes, invalidSessions };
    },
    sessions: () => loadSessions(store),
    async recordSession(input, execute) {
      const at = rt.now();
      const [tree, notes] = await rt.snapshot();
      const plan = planSession(input, {
        tree,
        notes,
        sessions: (await loadSessions(store)).sessions,
        now: at,
        newSessionId: () => rt.newSessionId(at),
        newCoachId: rt.newCoachId,
        exists: (rel) => tree.exists(rel),
      });
      if (!execute || plan.errors.length) return { ...plan, executed: false };
      await executeSession(store, plan);
      return { ...plan, executed: true };
    },
    async dueForReview(today) {
      const day = today ?? localDate(rt.now());
      const { notes, invalidSessions, map } = await rt.notesWithHistory();
      const resources = notes.filter(
        (n) =>
          n.bucket === 'resources' &&
          !n.raw &&
          !n.expression &&
          !n.slide &&
          !n.areaProfile &&
          !n.skill &&
          !n.readingItem &&
          n.frontmatter.type !== READING_NOTES_TYPE &&
          n.frontmatter.type !== STRUCTURE_TYPE,
      );
      const carried = new Set(notes.map((n) => n.coachId).filter(Boolean));
      const created = (n: NoteWithHistory) =>
        typeof n.frontmatter.created === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(n.frontmatter.created)
          ? n.frontmatter.created
          : null;
      const dueOn = (
        n: NoteWithHistory,
      ): { date: string; first: boolean } | null => {
        if (n.history.nextReview !== null)
          return { date: n.history.nextReview, first: false };
        const c =
          isConceptNote(n) && n.history.mastery === 'unsparred'
            ? created(n)
            : null;
        return c ? { date: addDays(c, 1), first: true } : null;
      };
      const due = resources
        .map((n) => ({ n, at: dueOn(n) }))
        .filter(
          (
            x,
          ): x is {
            n: NoteWithHistory;
            at: { date: string; first: boolean };
          } => x.at !== null && x.at.date <= day,
        )
        .sort((a, b) =>
          a.at.date < b.at.date
            ? -1
            : a.at.date > b.at.date
              ? 1
              : a.n.path < b.n.path
                ? -1
                : a.n.path > b.n.path
                  ? 1
                  : 0,
        );
      return {
        today: day,
        due: interleave(due, (x) => queueKey(x.n, notes)).map(({ n, at }) => ({
          path: n.path,
          title: n.title,
          concept: n.concept,
          coachId: n.coachId,
          nextReview: at.date,
          mastery: n.history.mastery,
          firstReview: at.first,
          book: n.concept ? conceptBook(n, notes) : null,
          group: n.concept ? groupOf(n, notes) : null,
          topic: n.concept ? topicOf(n) : null,
        })),
        unsparred: resources
          .filter((n) => n.history.mastery === 'unsparred')
          .map((n) => ({ path: n.path, title: n.title, concept: n.concept })),
        orphaned: [...map.entries()]
          .filter(([id]) => !carried.has(id))
          .map(([coachId, h]) => ({ coachId, lastSession: h.lastSession })),
        invalidSessions,
      };
    },
    async tier2Payload(sessionId, opts) {
      const { sessions } = await loadSessions(store);
      const session = sessions.find((s) => s.session_id === sessionId);
      if (!session) return null;
      if (!opts?.includeAssertions) return tier2Payload(session);
      const assertions = new Map<string, string[]>();
      for (const n of await scanVault(store, parse)) {
        const concept = n.coachId ? conceptOf(n) : null;
        if (concept) assertions.set(n.coachId!, concept.fields.coreAssertions);
      }
      return tier2Payload(session, assertions);
    },
    async climb(note) {
      return climbs(
        await scanVault(store, parse),
        (await loadSessions(store)).sessions,
        note,
      );
    },
    rebuildClimb: async (execute, versions) =>
      applyNoteWrites(
        rt.deps,
        rebuildClimbs(
          ...(await rt.snapshot()),
          (await loadSessions(store)).sessions,
        ),
        execute,
        versions,
      ),
    addReadingNotes: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        addReadingNotes(
          ...(await rt.snapshot()),
          (await loadSessions(store)).sessions,
          input,
          localDate(rt.now()),
        ),
        execute,
        versions,
      ),
    writeStructure: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        writeStructure(
          ...(await rt.snapshot()),
          (await loadSessions(store)).sessions,
          input,
          localDate(rt.now()),
        ),
        execute,
        versions,
      ),
    saveGuideline: async (input, execute) =>
      applyNoteWrites(
        rt.deps,
        saveGuideline(
          ...(await rt.snapshot()),
          (await loadSessions(store)).sessions,
          input,
        ),
        execute,
      ),
    extendConcept: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        extendConcept(
          ...(await rt.snapshot()),
          (await loadSessions(store)).sessions,
          input,
        ),
        execute,
        versions,
      ),
    listTopics: async () => listTopics(await scanVault(store, parse)),
    async climbView() {
      const files = (await store.list(SKETCHES_FOLDER))
        .map((e) => e.name)
        .filter((f) => f.endsWith('.png'))
        .sort()
        .map((f) => posix.join(SKETCHES_FOLDER, f));
      return climbView(
        await scanVault(store, parse),
        (await loadSessions(store)).sessions,
        files,
      );
    },
    revealStructure: async (book) =>
      revealStructure(await scanVault(store, parse), book),
    async saveSketch(target, png, execute) {
      const plan = planSketch(
        ...(await rt.snapshot()),
        target,
        png,
        localDate(rt.now()),
      );
      if (!execute || plan.errors.length || !plan.path)
        return { ...plan, executed: false };
      await store.writeBytes(plan.path, png, { create: true });
      return { ...plan, executed: true };
    },
    async sketch(path) {
      const rel = posix.normalize(String(path).replace(/^\/+/, ''));
      if (
        !rel.startsWith(`${SKETCHES_FOLDER}/`) ||
        !rel.endsWith('.png') ||
        rel.includes('..') ||
        posix.dirname(rel) !== SKETCHES_FOLDER
      )
        return null;
      try {
        return await store.readBytes(rel);
      } catch {
        return null;
      }
    },
  };
}
