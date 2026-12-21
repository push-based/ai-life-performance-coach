import {
  extractPdfFootnotes,
  type PdfInternalLink,
  type PdfRawTextItem,
} from './footnotes.js';

function item(
  str: string,
  x: number,
  y: number,
  width: number,
  height = 15,
  hasEOL = false,
): PdfRawTextItem {
  return { str, x, y, width, height, hasEOL };
}

describe('extractPdfFootnotes', () => {
  it('resolves Roman chapter footnotes and strips consumed chapter-end footnote lines', () => {
    const pages: PdfRawTextItem[][] = [
      [
        item('personal knowledge management.', 72, 411, 278.9, 15, false),
        item('I', 350.9, 416.3, 3.9, 11.3, false),
        item(' Next sentence.', 356, 411, 100, 15, true),
      ],
      [
        item('Like a bicycle for the mind,', 72, 514.5, 156, 15, false),
        item('II', 228.3, 519.8, 7.7, 11.3, true),
      ],
      [
        item('Final body line of chapter.', 72, 451.5, 220, 15, true),
        item(
          'I. The field of PKM emerged in the 1990s',
          72,
          406.9,
          420,
          11.3,
          true,
        ),
        item('to help university students.', 72, 391.5, 210, 11.3, true),
        item(
          'II. This metaphor was first used by Steve Jobs.',
          72,
          337.5,
          380,
          11.3,
          true,
        ),
      ],
    ];

    const links: PdfInternalLink[] = [
      {
        sourcePage: 1,
        rect: [350.9, 412.5, 354.8, 427.5],
        destPage: 3,
        destY: 418.1,
      },
      {
        sourcePage: 2,
        rect: [228.3, 516, 236, 531],
        destPage: 3,
        destY: 349.1,
      },
      {
        sourcePage: 3,
        rect: [72.1, 403.1, 76, 418.1],
        destPage: 1,
        destY: 427.5,
      },
    ];

    const result = extractPdfFootnotes(pages, links);
    expect(result.footnotes).toEqual([
      {
        id: 'fn-1-I',
        page: 1,
        marker: 'I',
        text: 'The field of PKM emerged in the 1990s to help university students.',
      },
      {
        id: 'fn-2-II',
        page: 2,
        marker: 'II',
        text: 'This metaphor was first used by Steve Jobs.',
      },
    ]);
    expect(result.pages[0]).toBe(
      'personal knowledge management.[^fn-1-I] Next sentence.\n',
    );
    expect(result.pages[1]).toBe('Like a bicycle for the mind,[^fn-2-II]\n');
    expect(result.pages[2]).toBe('Final body line of chapter.\n');
  });

  it('resolves Arabic back-matter endnotes including punctuation-adjacent markers and stops at chapter headings', () => {
    const pages: PdfRawTextItem[][] = [
      [
        item('remarkable 34 gigabytes', 72, 330.8, 140, 15, false),
        item(',', 212.1, 330.8, 3, 15, false),
        item('1', 215.2, 336, 5.4, 11.3, true),
      ],
      [
        item('CHAPTER 2: WHAT IS A SECOND BRAIN?', 72, 692.3, 250, 11.3, true),
        item('1 Nick Bilton, “34 Gigabytes,”', 84, 678, 220, 11.3, false),
        item('New York Times', 308, 678, 90, 11.3, true),
        item('2009.', 93, 663, 40, 11.3, true),
        item('CHAPTER 3: NEXT CHAPTER', 72, 620, 200, 11.3, true),
      ],
    ];

    const links: PdfInternalLink[] = [
      {
        sourcePage: 1,
        rect: [215.2, 332.6, 220.6, 347.6],
        destPage: 2,
        destY: 689.6,
      },
    ];

    const result = extractPdfFootnotes(pages, links);
    expect(result.footnotes).toEqual([
      {
        id: 'fn-1-1',
        page: 1,
        marker: '1',
        text: 'Nick Bilton, “34 Gigabytes,” New York Times 2009.',
      },
    ]);
    expect(result.pages[0]).toBe('remarkable 34 gigabytes,[^fn-1-1]\n');
  });

  it('ignores non-footnote internal links whose target does not start with the marker', () => {
    const pages: PdfRawTextItem[][] = [
      [item('1', 72, 700, 6, 12, true)],
      [item('Chapter 1: Where It All Started', 72, 700, 220, 18, true)],
    ];
    const links: PdfInternalLink[] = [
      {
        sourcePage: 1,
        rect: [72, 698, 78, 712],
        destPage: 2,
        destY: 710,
      },
    ];

    const result = extractPdfFootnotes(pages, links);
    expect(result.footnotes).toEqual([]);
    expect(result.pages[0]).toBe('1\n');
  });

  it('collects endnote text that wraps onto the top of the next page', () => {
    const pages: PdfRawTextItem[][] = [
      [
        item('A claim.', 72, 500, 50, 15, false),
        item('1', 123, 505, 5, 11.3, true),
      ],
      [item('1 First line of endnote', 84, 90, 200, 11.3, true)],
      [
        item('continued on next page.', 93, 700, 180, 11.3, true),
        item('2 Second endnote.', 84, 660, 140, 11.3, true),
      ],
    ];
    const links: PdfInternalLink[] = [
      {
        sourcePage: 1,
        rect: [123, 502, 128, 516],
        destPage: 2,
        destY: 100,
      },
    ];

    const result = extractPdfFootnotes(pages, links);
    expect(result.footnotes).toEqual([
      {
        id: 'fn-1-1',
        page: 1,
        marker: '1',
        text: 'First line of endnote continued on next page.',
      },
    ]);
  });
});
