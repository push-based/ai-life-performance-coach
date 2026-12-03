import { posix } from '@ai-coach/util-path';
import {
  noteResolver,
  PACKETS_FOLDER,
  PARA_FOLDERS,
  type VaultNote,
  type VaultTree,
} from '@ai-coach/vault-domain';

export const OLD_NOTES = posix.join(PARA_FOLDERS.archive, 'old notes');
export const RESOURCE_PACKETS = posix.join(
  PARA_FOLDERS.resources,
  PACKETS_FOLDER,
);

export type FilingAction =
  | { op: 'rename'; from: string; to: string }
  | { op: 'create'; to: string }
  | { op: 'move'; from: string; to: string }
  | { op: 'write'; to: string }
  | { op: 'update'; to: string }
  | { op: 'remove_empty'; from: string };

export interface KeepSuggestion {
  path: string;
  to: string;
  reasons: string[];
}

export interface FilingPlan {
  actions: FilingAction[];
  collisions: string[];
  errors: string[];
  warnings: string[];
  contents?: Record<string, string>;
  suggestions?: KeepSuggestion[];
}

export interface ArchiveOptions {
  keep?: { note: string; to?: string }[];
  keepSuggested?: boolean;
}

export interface InitOptions {
  areas?: string[];
}

export const CANONICAL = new Set<string>(Object.values(PARA_FOLDERS));
export const isHidden = (name: string) => name.startsWith('.');

export const emptyFilingPlan = (): FilingPlan => ({
  actions: [],
  collisions: [],
  errors: [],
  warnings: [],
});

export function filesIn(tree: VaultTree, dir: string): string[] {
  return tree
    .entries(dir)
    .filter((e) => e.isFile())
    .map((e) => e.name);
}

export function filesUnder(tree: VaultTree, dir: string, rel = ''): string[] {
  return tree
    .entries(posix.join(dir, rel))
    .filter((e) => !isHidden(e.name))
    .flatMap((e) =>
      e.isDirectory()
        ? filesUnder(tree, dir, posix.join(rel, e.name))
        : [posix.join(rel, e.name)],
    );
}

const UNSAFE = /[\\/:*?"<>|#^[\]]/g;

export function safeName(name: string): string | null {
  const s = name
    .replace(UNSAFE, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '');
  return /[^\s-]/.test(s) ? s : null;
}

export function brokenByMove(
  notes: VaultNote[],
  from: string,
  to: string,
): string[] {
  const before = noteResolver(notes);
  const after = noteResolver(notes, { from, to });
  const out: string[] = [];
  for (const n of notes) {
    for (const l of n.links.filter((l) => l.kind === 'markdown')) {
      const was = before.resolve(n.path, l);
      if (!was || (n.path !== from && was !== from)) continue;
      const now = after.resolve(n.path === from ? to : n.path, l);
      if (now !== (was === from ? to : was))
        out.push(`${n.path} → ${l.target}`);
    }
  }
  return out;
}
