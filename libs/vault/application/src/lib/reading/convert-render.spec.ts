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

  it('completes a mid-sentence split across consecutive pages while keeping all page headings', () => {
    const pdf: PdfText = {
      title: book.title,
      author: book.author,
      pages: [
        'I noticed that many people took notes, but that very few did so',
        'in a systematic, intentional way. The rest relied on memory.',
      ],
      outline: [],
    };
    const md = renderChapter(
      book,
      unit,
      `${book.folder}/chapters/01 Introduction.md`,
      pdf,
    );
    expect(md).toContain(
      '## Page 1\n\nI noticed that many people took notes, but that very few did so in a systematic, intentional way.',
    );
    expect(md).toContain('## Page 2\n\nThe rest relied on memory.');
  });

  it('rejoins cross-page hyphenated words cleanly', () => {
    const pdf: PdfText = {
      title: book.title,
      author: book.author,
      pages: [
        'We spend too much time organi-',
        'zing our notes instead of using them. Focus on action.',
      ],
      outline: [],
    };
    const md = renderChapter(
      book,
      unit,
      `${book.folder}/chapters/01 Introduction.md`,
      pdf,
    );
    expect(md).toContain(
      '## Page 1\n\nWe spend too much time organizing our notes instead of using them.',
    );
    expect(md).toContain('## Page 2\n\nFocus on action.');
  });

  it('preserves footnote markers at sentence end and does not merge complete sentences with footnotes or quotes', () => {
    const pdf: PdfText = {
      title: book.title,
      author: book.author,
      pages: [
        'He called it "the extended mind."[^fn-1-1]',
        'Another sentence starts here and continues',
        'with a citation.[^fn-3-2] Final thought.',
      ],
      outline: [],
      footnotes: [
        { id: 'fn-1-1', page: 1, marker: '1', text: 'Clark & Chalmers.' },
        { id: 'fn-3-2', page: 3, marker: '2', text: 'Forte, 2022.' },
      ],
    };
    const threePageUnit: Unit = { ...unit, from: 1, to: 3 };
    const md = renderChapter(
      book,
      threePageUnit,
      `${book.folder}/chapters/01 Introduction.md`,
      pdf,
    );
    expect(md).toContain(
      '## Page 1\n\nHe called it "the extended mind."[^fn-1-1]',
    );
    expect(md).toContain(
      '## Page 2\n\nAnother sentence starts here and continues with a citation.[^fn-3-2]',
    );
    expect(md).toContain('## Page 3\n\nFinal thought.');
  });

  it('keeps headings, list items, and complete sentences untouched', () => {
    const cases: Array<[string, string]> = [
      ['# Chapter One', 'In this chapter we explore the method.'],
      ['CHAPTER ONE', 'In this chapter we explore the method.'],
      ['Organize for Action', 'In this chapter we explore the method.'],
      ['- First item\n- Second item', 'Third item finishes here.'],
      ['Consider these points', '- First bullet.\n- Second bullet.'],
      ['Are you ready?', 'Let us begin.'],
      ['Three steps:', 'Capture everything first.'],
      ['And then…', 'Everything changed.'],
    ];

    for (const [p1, p2] of cases) {
      const pdf: PdfText = {
        title: book.title,
        author: book.author,
        pages: [p1, p2],
        outline: [],
      };
      const md = renderChapter(
        book,
        unit,
        `${book.folder}/chapters/01 Introduction.md`,
        pdf,
      );
      const expectedP1 = p1.startsWith('#') ? `\\${p1}` : p1;
      expect(md).toContain(`## Page 1\n\n${expectedP1}\n\n## Page 2\n\n${p2}`);
    }
  });

  it('ignores abbreviations and decimals when locating the first sentence boundary', () => {
    const pdf: PdfText = {
      title: book.title,
      author: book.author,
      pages: [
        'Research conducted by',
        'Dr. Smith showed a 3.5x gain in recall. Subsequent studies confirmed it.',
      ],
      outline: [],
    };
    const md = renderChapter(
      book,
      unit,
      `${book.folder}/chapters/01 Introduction.md`,
      pdf,
    );
    expect(md).toContain(
      '## Page 1\n\nResearch conducted by Dr. Smith showed a 3.5x gain in recall.',
    );
    expect(md).toContain('## Page 2\n\nSubsequent studies confirmed it.');
  });

  it('keeps the next page heading intact when its entire text completes the previous sentence', () => {
    const pdf: PdfText = {
      title: book.title,
      author: book.author,
      pages: [
        'This sentence wraps onto the next page',
        'and ends right there.',
      ],
      outline: [],
    };
    const md = renderChapter(
      book,
      unit,
      `${book.folder}/chapters/01 Introduction.md`,
      pdf,
    );
    expect(md).toContain(
      '## Page 1\n\nThis sentence wraps onto the next page and ends right there.',
    );
    expect(md).toContain('## Page 2\n\n_(no text on this page)_');
  });

  it('does not pull text across chapter boundaries', () => {
    const pdf: PdfText = {
      title: book.title,
      author: book.author,
      pages: ['Chapter one ends mid-sentence', 'and chapter two begins here.'],
      outline: [],
    };
    const singlePageUnit: Unit = { ...unit, from: 1, to: 1 };
    const md = renderChapter(
      book,
      singlePageUnit,
      `${book.folder}/chapters/01 Introduction.md`,
      pdf,
    );
    expect(md).toContain('## Page 1\n\nChapter one ends mid-sentence\n');
    expect(md).not.toContain('and chapter two begins here.');
  });
});
