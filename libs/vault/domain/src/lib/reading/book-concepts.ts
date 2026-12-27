import type { VaultNote } from '../note/note.js';
import { noteResolver } from '../vault/graph.js';
import { isHandwrittenNotePath } from './handwritten.js';
import { conceptOf } from './passages.js';

export const READING_NOTES_TYPE = 'reading-notes';

export function chaptersOf(
  concept: VaultNote,
  notes: VaultNote[],
  resolver = noteResolver(notes),
): VaultNote[] {
  const c = conceptOf(concept);
  if (!c) return [];
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const out: VaultNote[] = [];
  const add = (raw: VaultNote | undefined) => {
    if (raw?.raw && !isHandwrittenNotePath(raw.path) && !out.includes(raw)) {
      out.push(raw);
    }
  };
  for (const p of c.fields.passages) add(byPath.get(p.note));
  for (const ref of c.fields.fromNotes) {
    const fromNote = byPath.get(ref);
    if (
      fromNote?.frontmatter.type === READING_NOTES_TYPE &&
      typeof fromNote.frontmatter.chapter === 'string'
    ) {
      add(byPath.get(fromNote.frontmatter.chapter));
    }
  }
  for (const link of concept.links) {
    const target = resolver.resolve(concept.path, link);
    if (target) add(byPath.get(target));
  }
  return out;
}
