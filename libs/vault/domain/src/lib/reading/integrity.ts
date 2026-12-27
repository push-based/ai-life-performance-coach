import type { VaultNote } from '../note/note.js';
import { conceptBooks, isConceptNote } from '../climb/evidence.js';
import { structureOf } from '../climb/structure.js';
import { READING_NOTES_TYPE } from './book-concepts.js';
import { isHandwrittenNotePath } from './handwritten.js';
import { checkPassages, conceptOf } from './passages.js';

export type ReadingIntegrityKind =
  | 'broken_source_passage'
  | 'broken_from_note'
  | 'broken_reading_notes_chapter'
  | 'broken_structure_concept'
  | 'ungrouped_book_concept';

export interface ReadingIntegrityIssue {
  kind: ReadingIntegrityKind;
  path: string;
  target: string;
  detail: string;
}

export interface ReadingIntegrityReport {
  ok: boolean;
  issues: ReadingIntegrityIssue[];
}

export function checkReadingIntegrity(
  notes: VaultNote[],
): ReadingIntegrityReport {
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const issues: ReadingIntegrityIssue[] = [];

  const placedByBook = new Map<string, Set<string>>();
  const booksWithStructure = new Set<string>();

  for (const n of notes) {
    if (n.frontmatter.type === READING_NOTES_TYPE) {
      const ch = n.frontmatter.chapter;
      if (typeof ch !== 'string' || !ch.trim()) {
        issues.push({
          kind: 'broken_reading_notes_chapter',
          path: n.path,
          target: '',
          detail: 'reading-notes frontmatter is missing chapter',
        });
      } else {
        const target = byPath.get(ch);
        if (!target || target.rawRole !== 'chapter') {
          issues.push({
            kind: 'broken_reading_notes_chapter',
            path: n.path,
            target: ch,
            detail: !target
              ? `no chapter note at ${ch}`
              : `${ch} is not a chapter of a converted book`,
          });
        }
      }
    }

    const s = structureOf(n);
    if (s) {
      if (s.book) booksWithStructure.add(s.book);
      for (const g of s.groups) {
        for (const cPath of g.concepts) {
          const target = byPath.get(cPath);
          if (!target || !isConceptNote(target)) {
            issues.push({
              kind: 'broken_structure_concept',
              path: n.path,
              target: cPath,
              detail: !target
                ? `no concept note at ${cPath}`
                : `${cPath} is not a concept note`,
            });
          } else if (s.book) {
            const set = placedByBook.get(s.book) ?? new Set<string>();
            set.add(cPath);
            placedByBook.set(s.book, set);
          }
        }
      }
    }
  }

  for (const n of notes) {
    if (!isConceptNote(n)) continue;
    const c = conceptOf(n);
    if (!c) continue;

    for (const check of checkPassages(notes, c.fields.passages)) {
      if (!check.found) {
        issues.push({
          kind: 'broken_source_passage',
          path: n.path,
          target: check.note,
          detail: check.problem ?? 'passage not found',
        });
      }
    }

    for (const ref of c.fields.fromNotes) {
      const target = byPath.get(ref);
      if (!target || (target.raw && !isHandwrittenNotePath(target.path))) {
        issues.push({
          kind: 'broken_from_note',
          path: n.path,
          target: ref,
          detail: !target
            ? `no note at ${ref}`
            : `${ref} is a raw resource, not a reading note`,
        });
      }
    }

    for (const book of conceptBooks(n, notes)) {
      if (!placedByBook.get(book)?.has(n.path)) {
        issues.push({
          kind: 'ungrouped_book_concept',
          path: n.path,
          target: book,
          detail: booksWithStructure.has(book)
            ? `not placed in structure note for "${book}"`
            : `book "${book}" has no structure note yet`,
        });
      }
    }
  }

  return { ok: issues.length === 0, issues };
}
