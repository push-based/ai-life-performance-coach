import { renderChapter } from './convert-render.js';
import type { PdfText, Unit } from './convert-units.js';

describe('renderChapter', () => {
  const book = {
    title: 'Second Brain',
    author: 'Tiago Forte',
    folder: '3.Resources/0.Raw/Books/Tiago Forte/Second Brain',
    pdfPath: '3.Resources/0.Raw/Books/Tiago Forte/Second Brain/book.pdf',
    date: '2026-12-21',
  };

  const unit: Unit = {
    seq: 1,
    title: 'Introduction',
    shortTitle: 'Introduction',
    part: null,
    from: 1,
    to: 2,
    section: null,
    chars: 40,
  };

  it('emits Obsidian-compatible footnote definitions for pages within the chapter', () => {
    const pdf: PdfText = {
      title: book.title,
      author: book.author,
      pages: [
        'Personal knowledge management.[^fn-1-I]',
        'Second page claim.[^fn-2-1]',
        'Other chapter.[^fn-3-I]',
      ],
      outline: [],
      footnotes: [
        {
          id: 'fn-1-I',
          page: 1,
          marker: 'I',
          text: 'The field of PKM emerged in the 1990s.',
        },
        {
          id: 'fn-2-1',
          page: 2,
          marker: '1',
          text: 'Erik Brynjolfsson, The Second Machine Age.',
        },
        {
          id: 'fn-3-I',
          page: 3,
          marker: 'I',
          text: 'Belongs to chapter 2.',
        },
      ],
    };

    const md = renderChapter(
      book,
      unit,
      `${book.folder}/chapters/01 Introduction.md`,
      pdf,
    );
    expect(md).toContain('Personal knowledge management.[^fn-1-I]');
    expect(md).toContain('[^fn-1-I]: The field of PKM emerged in the 1990s.');
    expect(md).toContain(
      '[^fn-2-1]: Erik Brynjolfsson, The Second Machine Age.',
    );
    expect(md).not.toContain('[^fn-3-I]');
  });

  it('renders identically without trailing footnote blocks when no footnotes exist', () => {
    const pdf: PdfText = {
      title: book.title,
      author: book.author,
      pages: ['Plain page one.', 'Plain page two.'],
      outline: [],
    };
    const md = renderChapter(
      book,
      unit,
      `${book.folder}/chapters/01 Introduction.md`,
      pdf,
    );
    expect(md.endsWith('Plain page two.\n')).toBe(true);
  });
});
