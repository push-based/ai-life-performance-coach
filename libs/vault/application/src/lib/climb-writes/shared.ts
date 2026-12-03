import { posix } from '@ai-coach/util-path';
import {
  PARA_FOLDERS,
  type SessionRecord,
  type VaultNote,
  type VaultTree,
} from '@ai-coach/vault-domain';
import { CONCEPTS_FOLDER } from '../concept/index.js';
import type { NoteWrites } from '../plans/index.js';
import {
  CLIMB_STEPS,
  chaptersOf,
  climbOf,
  isConceptNote,
  withClimb,
} from '../climb/index.js';

export const READING_NOTES_FOLDER = posix.join(
  PARA_FOLDERS.resources,
  'Reading notes',
);
export const STRUCTURES_FOLDER = posix.join(CONCEPTS_FOLDER, 'Structures');
export const NOTE_SHARE_WARNING = 0.2;

export interface ClimbWritePlan extends NoteWrites {
  warnings: string[];
  climbs: { path: string; climb: Record<string, string | null> }[];
}

export const emptyClimbPlan = (): ClimbWritePlan => ({
  errors: [],
  warnings: [],
  originals: {},
  writes: {},
  created: [],
  climbs: [],
});

export function current(
  tree: VaultTree,
  plan: ClimbWritePlan,
  path: string,
): string {
  if (path in plan.writes) return plan.writes[path];
  if (!(path in plan.originals)) plan.originals[path] = tree.text(path);
  return plan.originals[path];
}

export function put(
  tree: VaultTree,
  plan: ClimbWritePlan,
  path: string,
  content: string,
  create = false,
): void {
  if (create) plan.created.push(path);
  else current(tree, plan, path);
  plan.writes[path] = content;
}

function afterPlan(
  tree: VaultTree,
  notes: VaultNote[],
  plan: ClimbWritePlan,
): VaultNote[] {
  const out = notes.map((n) =>
    n.path in plan.writes ? tree.noteOf(n.path, plan.writes[n.path]) : n,
  );
  for (const p of plan.created) out.push(tree.noteOf(p, plan.writes[p]));
  return out;
}

export function refreshClimbs(
  tree: VaultTree,
  notes: VaultNote[],
  sessions: SessionRecord[],
  plan: ClimbWritePlan,
  paths: string[],
): void {
  const after = afterPlan(tree, notes, plan);
  for (const path of paths) {
    const note = after.find((n) => n.path === path);
    if (!note || !isConceptNote(note)) continue;
    const c = climbOf(note, after, sessions);
    if (c.current) continue;
    put(tree, plan, path, withClimb(current(tree, plan, path), c.steps));
    plan.climbs.push({
      path,
      climb: Object.fromEntries(
        CLIMB_STEPS.map((s) => [s, c.steps[s]?.date ?? null]),
      ),
    });
  }
}

export const conceptsQuoting = (notes: VaultNote[], chapter: string) =>
  notes
    .filter(isConceptNote)
    .filter((c) => chaptersOf(c, notes).some((ch) => ch.path === chapter))
    .map((c) => c.path);
