import { stripVTControlCharacters } from 'node:util';
import type { NoteDetails } from '@ai-coach/application';
import { formatMastery, formatNoteWhere, formatNumbered } from './format.js';

describe('format helpers', () => {
  it('formats mastery labels and numbered items', () => {
    expect(stripVTControlCharacters(formatMastery('tier2_passed'))).toBe(
      'tier2_passed',
    );
    expect(formatNumbered(0, 'First')).toBe('  1. First');
    expect(formatNumbered(9, 'Tenth', 4)).toBe('  10. Tenth');
  });

  it('formats note locations for chapters and standalone notes', () => {
    expect(
      formatNoteWhere({
        chapter: { book: 'Book', part: 'Part 1', pages: '10-20' },
      } as NoteDetails),
    ).toBe('Book, Part 1, pages 10-20');
    expect(
      formatNoteWhere({ container: '3.Resources/Tech' } as NoteDetails),
    ).toBe('3.Resources/Tech');
    expect(formatNoteWhere({} as NoteDetails)).toBe('3.Resources');
  });
});
