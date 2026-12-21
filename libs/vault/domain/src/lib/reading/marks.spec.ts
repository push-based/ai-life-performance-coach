import {
  applyMark,
  chapterFootnotesOf,
  editPageContent,
  pageSection,
} from './marks.js';

describe('chapter footnotes and page marks', () => {
  const chapter = [
    '# Chapter 1',
    '',
    '## Page 6',
    '',
    'Personal knowledge management.[^fn-6-I] Next idea.',
    '',
    '## Page 8',
    '',
    'Final sentence of chapter.',
    '',
    '[^fn-6-I]: The field of PKM emerged in the 1990s.',
    '',
    '[^fn-8-1]: Multi-line',
    '  endnote continuation.',
    '',
  ].join('\n');

  it('extracts chapter footnote definitions including indented continuations', () => {
    expect(chapterFootnotesOf(chapter)).toEqual({
      'fn-6-I': 'The field of PKM emerged in the 1990s.',
      'fn-8-1': 'Multi-line endnote continuation.',
    });
  });

  it('excludes trailing chapter footnote definitions from the last page section', () => {
    const last = pageSection(chapter, 8);
    expect(last?.text).toBe('Final sentence of chapter.');
  });

  it('preserves trailing chapter footnotes when editing marks on the last page', () => {
    const edited = editPageContent(chapter, 8, undefined, (text) =>
      applyMark(text, 0, 5, 'bold'),
    );
    expect(edited.ok).toBe(true);
    if (edited.ok) {
      expect(edited.text).toBe('**Final** sentence of chapter.');
      expect(edited.content).toContain(
        '[^fn-6-I]: The field of PKM emerged in the 1990s.',
      );
      expect(edited.content).toContain('[^fn-8-1]: Multi-line');
    }
  });
});
