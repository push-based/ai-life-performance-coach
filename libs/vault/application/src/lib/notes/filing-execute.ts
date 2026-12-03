import type { NoteStore } from '../ports/note-store.js';
import type { FilingPlan } from './filing-types.js';

export async function executeFiling(
  store: NoteStore,
  plan: FilingPlan,
): Promise<void> {
  if (plan.errors.length || plan.collisions.length)
    throw new Error('refusing to apply a plan with errors or collisions');
  for (const a of plan.actions) {
    switch (a.op) {
      case 'rename':
        await store.moveDir(a.from, a.to);
        break;
      case 'create':
        await store.makeDir(a.to);
        break;
      case 'move':
        if (await store.isDir(a.from)) await store.moveDir(a.from, a.to);
        else await store.moveFile(a.from, a.to);
        break;
      case 'write':
        await store.writeText(a.to, plan.contents![a.to], { create: true });
        break;
      case 'update':
        await store.replaceText(a.to, plan.contents![a.to]);
        break;
      case 'remove_empty':
        await store.removeEmptyDirs(a.from);
        break;
    }
  }
}
