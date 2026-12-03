import { tier2Payload } from '@ai-coach/vault-domain';
import { scanVault } from '../scan/scan.js';
import { loadSessions } from '../scan/sessions.js';
import { executeSession, localDate, planSession } from '../record/index.js';
import { conceptOf } from '../concept/index.js';
import {
  addDays,
  conceptBook,
  groupOf,
  interleave,
  isConceptNote,
  queueKey,
  READING_NOTES_TYPE,
  STRUCTURE_TYPE,
  topicOf,
} from '../climb/index.js';
import type { NoteWithHistory, Vault } from './types.js';
import type { VaultRuntime } from './helpers.js';

export function createSessionsSlice(
  rt: VaultRuntime,
): Pick<
  Vault,
  | 'notesWithHistory'
  | 'sessions'
  | 'recordSession'
  | 'dueForReview'
  | 'tier2Payload'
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
  };
}
