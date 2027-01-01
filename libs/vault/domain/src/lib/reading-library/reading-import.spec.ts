import {
  mapShelfToStatus,
  normalizeImportedRating,
  normalizeImportedReadingRecords,
  parseGoodreadsCsv,
  parseMarkdownReadingList,
  readingDedupKey,
} from './reading-import.js';

describe('readingDedupKey', () => {
  it('normalizes diacritics, Polish ł, case, punctuation, and whitespace', () => {
    expect(readingDedupKey('Solaris', 'Stanisław Lem')).toBe(
      readingDedupKey('solaris!', 'Stanislaw  Lem'),
    );
    expect(readingDedupKey('Diuna: Mesjasz', 'Frank Herbert')).toBe(
      'diuna mesjasz::frank herbert',
    );
    expect(readingDedupKey('Refactoring', null)).toBe('refactoring::');
  });
});

describe('mapShelfToStatus', () => {
  it('maps Goodreads and Polish lubimyczytac.pl shelves to statuses', () => {
    expect(mapShelfToStatus('read')).toBe('read');
    expect(mapShelfToStatus('currently-reading')).toBe('reading');
    expect(mapShelfToStatus('to-read')).toBe('planned');
    expect(mapShelfToStatus('Przeczytane')).toBe('read');
    expect(mapShelfToStatus('Teraz czytam')).toBe('reading');
    expect(mapShelfToStatus('Chcę przeczytać')).toBe('planned');
    expect(mapShelfToStatus('Porzucone')).toBe('dropped');
    expect(mapShelfToStatus('Wstrzymane')).toBe('paused');
    expect(mapShelfToStatus('Odłożone')).toBe('paused');
    expect(mapShelfToStatus('unknown-shelf')).toBeNull();
  });
});

describe('normalizeImportedRating', () => {
  it('normalizes 5-point and 10-point ratings and treats 0 as null', () => {
    expect(normalizeImportedRating(0)).toBeNull();
    expect(normalizeImportedRating(null)).toBeNull();
    expect(normalizeImportedRating(4, 5)).toBe(4);
    expect(normalizeImportedRating(9, 10)).toBe(5);
    expect(normalizeImportedRating(8, 10)).toBe(4);
    expect(normalizeImportedRating(7, 10)).toBe(4);
    expect(normalizeImportedRating(1, 10)).toBe(1);
    expect(normalizeImportedRating(8)).toBe(4);
  });
});

describe('parseGoodreadsCsv', () => {
  it('parses RFC-4180 CSV with quoted commas, escaped quotes, CRLF, and shelf/category mapping', () => {
    const csv = [
      'Book Id,Title,Author,My Rating,Number of Pages,Date Read,Bookshelves,Exclusive Shelf,My Review',
      '1,"Designing Data-Intensive Applications, ""DDIA""",Martin Kleppmann,5,616,2025/04/12,"software, architecture, read",read,"Great book"',
      '2,Saga Vol. 1,Brian K. Vaughan,0,160,,"comics, sci-fi, to-read",to-read,',
      '3,Dune,Frank Herbert,4,688,2024/11/02,"sci-fi, fantasy",currently-reading,',
    ].join('\r\n');

    const items = parseGoodreadsCsv(csv);
    expect(items).toHaveLength(3);

    expect(items[0].input).toMatchObject({
      title: 'Designing Data-Intensive Applications, "DDIA"',
      author: 'Martin Kleppmann',
      rating: 5,
      total_pages: 616,
      finished_year: 2025,
      status: 'read',
      track: 'growth',
      format: 'book',
      categories: ['software', 'architecture'],
      body: 'Great book',
    });

    expect(items[1].input).toMatchObject({
      title: 'Saga Vol. 1',
      author: 'Brian K. Vaughan',
      rating: null,
      total_pages: 160,
      finished_year: null,
      status: 'planned',
      track: 'fun',
      format: 'comic',
      categories: ['comics', 'sci-fi'],
    });

    expect(items[2].input).toMatchObject({
      title: 'Dune',
      status: 'reading',
      track: 'fun',
      format: 'book',
      rating: 4,
      finished_year: 2024,
    });
  });

  it('returns empty array for empty or headerless CSV', () => {
    expect(parseGoodreadsCsv('')).toEqual([]);
    expect(parseGoodreadsCsv('Foo,Bar\n1,2')).toEqual([]);
  });
});

describe('parseMarkdownReadingList', () => {
  it('parses bulleted/checkbox lists with section headings and Markdown tables', () => {
    const md = [
      '## Currently Reading',
      '- [ ] Designing Data-Intensive Applications — Martin Kleppmann (2026) [software, architecture]',
      '## Read',
      '- [x] [Dune](https://example.com/dune) by Frank Herbert (2025) 5/5 [sci-fi]',
      '',
      '| Title | Author | Status | Rating | Pages | Year | Categories |',
      '| --- | --- | --- | --- | --- | --- | --- |',
      '| Solaris | Stanisław Lem | Przeczytane | 9/10 | 240 | 2025 | fantastyka, klasyka |',
      '| Thorgal | Grzegorz Rosiński | Chcę przeczytać | | 48 | | komiks |',
    ].join('\n');

    const items = parseMarkdownReadingList(md);
    expect(items).toHaveLength(4);

    expect(items[0].input).toMatchObject({
      title: 'Designing Data-Intensive Applications',
      author: 'Martin Kleppmann',
      status: 'reading',
      target_year: 2026,
      track: 'growth',
      categories: ['software', 'architecture'],
    });

    expect(items[1].input).toMatchObject({
      title: 'Dune',
      author: 'Frank Herbert',
      status: 'read',
      finished_year: 2025,
      rating: 5,
      track: 'fun',
      url: 'https://example.com/dune',
    });

    expect(items[2].input).toMatchObject({
      title: 'Solaris',
      author: 'Stanisław Lem',
      status: 'read',
      rating: 5,
      total_pages: 240,
      finished_year: 2025,
      track: 'fun',
      format: 'book',
    });

    expect(items[3].input).toMatchObject({
      title: 'Thorgal',
      author: 'Grzegorz Rosiński',
      status: 'planned',
      total_pages: 48,
      track: 'fun',
      format: 'comic',
    });
  });
});

describe('normalizeImportedReadingRecords', () => {
  it('handles lubimyczytac.pl shelves, Polish categories, and clamps currentPage > totalPages', () => {
    const normalized = normalizeImportedReadingRecords(
      [
        {
          title: 'Pułapki myślenia',
          author: 'Daniel Kahneman',
          shelf: 'Przeczytane',
          categories: ['psychologia', 'literatura faktu'],
          rating: 9,
          ratingScale: 10,
          currentPage: 700,
          totalPages: 668,
          dateRead: '2025-09-10',
        },
        {
          title: 'Wiedźmin',
          author: 'Andrzej Sapkowski',
          shelf: 'Wstrzymane',
          categories: ['fantastyka'],
          rating: 8,
          ratingScale: 10,
        },
      ],
      'growth',
    );

    expect(normalized).toHaveLength(2);
    expect(normalized[0].input).toMatchObject({
      status: 'read',
      track: 'growth',
      rating: 5,
      current_page: 668,
      total_pages: 668,
      finished_year: 2025,
    });
    expect(normalized[0].warnings).toContain(
      'currentPage exceeded totalPages and was clamped',
    );

    expect(normalized[1].input).toMatchObject({
      status: 'paused',
      track: 'fun',
      rating: 4,
    });
    expect(normalized[1].inferredTrack).toBe(true);
  });

  it('skips null and non-object entries safely', () => {
    const normalized = normalizeImportedReadingRecords([
      null,
      123,
      'invalid',
      { title: 'Dune' },
    ] as unknown as Parameters<typeof normalizeImportedReadingRecords>[0]);
    expect(normalized).toHaveLength(1);
    expect(normalized[0].input.title).toBe('Dune');
  });
});
