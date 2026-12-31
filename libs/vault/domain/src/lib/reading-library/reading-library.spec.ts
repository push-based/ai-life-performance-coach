import {
  isReadingFormat,
  isReadingItemStatus,
  isReadingTrack,
  READING_LIBRARY_FOLDER,
  readingItemOf,
  readingItemPath,
  readingProgressPercent,
  renderReadingItem,
} from './reading-library.js';

describe('reading-library domain', () => {
  it('validates track, format, and status guards', () => {
    expect(isReadingTrack('growth')).toBe(true);
    expect(isReadingTrack('fun')).toBe(true);
    expect(isReadingTrack('other')).toBe(false);

    expect(isReadingFormat('book')).toBe(true);
    expect(isReadingFormat('article')).toBe(true);
    expect(isReadingFormat('comic')).toBe(true);
    expect(isReadingFormat('video')).toBe(false);

    expect(isReadingItemStatus('planned')).toBe(true);
    expect(isReadingItemStatus('reading')).toBe(true);
    expect(isReadingItemStatus('read')).toBe(true);
    expect(isReadingItemStatus('paused')).toBe(true);
    expect(isReadingItemStatus('dropped')).toBe(true);
    expect(isReadingItemStatus('archived')).toBe(false);
  });

  it('builds deterministic library paths', () => {
    expect(READING_LIBRARY_FOLDER).toBe('2.Areas/Reading/Library');
    expect(readingItemPath('Designing Data-Intensive Applications')).toBe(
      '2.Areas/Reading/Library/Designing Data-Intensive Applications.md',
    );
  });

  it('computes bounded page progress percentages', () => {
    expect(readingProgressPercent(150, 300)).toBe(50);
    expect(readingProgressPercent(350, 300)).toBe(100);
    expect(readingProgressPercent(0, 300)).toBe(0);
    expect(readingProgressPercent(null, 300)).toBeNull();
    expect(readingProgressPercent(10, null)).toBeNull();
    expect(readingProgressPercent(10, 0)).toBeNull();
  });

  it('parses valid reading item frontmatter and merges genres into categories', () => {
    expect(readingItemOf({ frontmatter: { type: 'concept' } })).toBeNull();

    const parsed = readingItemOf({
      frontmatter: {
        type: 'reading',
        author: 'Martin Kleppmann',
        track: 'growth',
        format: 'book',
        status: 'reading',
        categories: ['Distributed Systems', 'Architecture'],
        genres: ['architecture', 'Engineering'],
        target_year: 2026,
        rating: 5,
        current_page: 142,
        total_pages: 560,
        distill_candidate: true,
        raw_source: '3.Resources/0.Raw/Books/Kleppmann/DDIA/index.md',
        skills: ['2.Areas/Learning/Skills/Distributed Systems.md'],
        areas: ['2.Areas/Engineering/Engineering.md'],
        goals: ['Master backend systems'],
        updated: '2026-12-31',
      },
    });
    expect(parsed).not.toBeNull();
    expect(parsed!.problems).toEqual([]);
    expect(parsed!.fields).toEqual({
      author: 'Martin Kleppmann',
      track: 'growth',
      format: 'book',
      status: 'reading',
      categories: ['Distributed Systems', 'Architecture', 'Engineering'],
      targetYear: 2026,
      finishedYear: null,
      rating: 5,
      currentPage: 142,
      totalPages: 560,
      url: null,
      estimatedMinutes: null,
      distillCandidate: true,
      rawSource: '3.Resources/0.Raw/Books/Kleppmann/DDIA/index.md',
      skills: ['2.Areas/Learning/Skills/Distributed Systems.md'],
      areas: ['2.Areas/Engineering/Engineering.md'],
      goals: ['Master backend systems'],
      updated: '2026-12-31',
    });
  });

  it('reports problems for invalid fields', () => {
    const parsed = readingItemOf({
      frontmatter: {
        type: 'reading',
        track: 'invalid',
        format: 'podcast',
        status: 'done',
        rating: 6,
        target_year: 1800,
        current_page: -2,
        total_pages: 0,
        estimated_minutes: 0,
        distill_candidate: 'yes',
      },
    });
    expect(parsed).not.toBeNull();
    expect(parsed!.problems.length).toBeGreaterThanOrEqual(8);
  });

  it('renders deterministic markdown for books and articles', () => {
    const article = renderReadingItem(
      {
        title: 'Parse, Don’t Validate',
        author: 'Alexis King',
        track: 'growth',
        format: 'article',
        status: 'read',
        categories: ['Type Systems'],
        finished_year: 2026,
        rating: 5,
        url: 'https://lexi-lambda.github.io/blog/2019/11/05/parse-dont-validate/',
        estimated_minutes: 18,
        distill_candidate: true,
        body: 'Strengthening types at boundaries eliminates redundant checks.',
      },
      '2026-12-31',
    );
    expect(article).toContain('type: "reading"');
    expect(article).toContain('format: "article"');
    expect(article).toContain('estimated_minutes: 18');
    expect(article).toContain('distill_candidate: true');
    expect(article).toContain('# Parse, Don’t Validate');
    expect(article).toContain(
      'Strengthening types at boundaries eliminates redundant checks.',
    );
  });
});
