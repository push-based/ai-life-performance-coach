import { noteFromContent, type VaultNote } from '../note/note.js';
import type { FrontmatterParser } from '../note/md.js';
import { buildVaultGraph } from '../vault/graph.js';
import { chaptersOf } from './book-concepts.js';
import {
  HANDWRITTEN_ROOT,
  HANDWRITTEN_TYPE,
  MAX_HANDWRITTEN_IMAGE_BYTES,
  MAX_HANDWRITTEN_PDF_BYTES,
  handwrittenFolderForDate,
  handwrittenMimeType,
  handwrittenNotePathForDate,
  handwrittenPageFilename,
  inboxMediaMimeType,
  inboxUploadCandidateName,
  isHandwrittenImagePath,
  isHandwrittenNotePath,
  isHandwrittenPdf,
  isInboxImagePath,
  isInboxMediaPath,
  isInboxPdfPath,
  isRawReadableImagePath,
  isSupportedHandwrittenImage,
  isSupportedInboxMedia,
  isValidCalendarDate,
  maxHandwrittenUploadBytes,
  parseHandwrittenNote,
  renderHandwrittenNote,
  validateInboxUploadFilename,
} from './index.js';
import { checkReadingIntegrity } from './integrity.js';

const simpleParser: FrontmatterParser = (content) => {
  const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) return { data: {}, content };
  const data: Record<string, unknown> = {};
  const lines = match[1].split('\n');
  let currentKey: string | null = null;
  for (const line of lines) {
    const item = line.match(/^\s+-\s+(.+)$/);
    if (item && currentKey) {
      const arr = Array.isArray(data[currentKey])
        ? (data[currentKey] as unknown[])
        : [];
      arr.push(JSON.parse(item[1]));
      data[currentKey] = arr;
      continue;
    }
    const kv = line.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!kv) continue;
    currentKey = kv[1];
    const raw = kv[2].trim();
    if (!raw) {
      data[currentKey] = [];
    } else if (raw === '[]') {
      data[currentKey] = [];
    } else {
      data[currentKey] = JSON.parse(raw);
    }
  }
  return { data, content: match[2] };
};

function makeNote(path: string, content: string): VaultNote {
  return noteFromContent(path, content, simpleParser);
}

describe('handwritten domain rules', () => {
  it('validates calendar dates strictly', () => {
    expect(isValidCalendarDate('2026-12-26')).toBe(true);
    expect(isValidCalendarDate('2024-02-29')).toBe(true);
    expect(isValidCalendarDate('2026-02-29')).toBe(false);
    expect(isValidCalendarDate('2026-13-01')).toBe(false);
    expect(isValidCalendarDate('2026-12-32')).toBe(false);
    expect(isValidCalendarDate('2026-1-2')).toBe(false);
  });

  it('whitelists only png, jpg, jpeg, webp images', () => {
    expect(handwrittenMimeType('0.Inbox/a.png')).toBe('image/png');
    expect(handwrittenMimeType('0.Inbox/a.JPG')).toBe('image/jpeg');
    expect(handwrittenMimeType('0.Inbox/a.jpeg')).toBe('image/jpeg');
    expect(handwrittenMimeType('0.Inbox/a.webp')).toBe('image/webp');
    expect(handwrittenMimeType('0.Inbox/a.heic')).toBeNull();
    expect(handwrittenMimeType('0.Inbox/a.pdf')).toBeNull();
    expect(handwrittenMimeType('0.Inbox/a.svg')).toBeNull();
    expect(isSupportedHandwrittenImage('0.Inbox/note.md')).toBe(false);
    expect(MAX_HANDWRITTEN_IMAGE_BYTES).toBe(10 * 1024 * 1024);
    expect(MAX_HANDWRITTEN_PDF_BYTES).toBe(25 * 1024 * 1024);

    expect(isHandwrittenPdf('0.Inbox/scan.PDF')).toBe(true);
    expect(isHandwrittenPdf('0.Inbox/a.png')).toBe(false);
    expect(inboxMediaMimeType('0.Inbox/scan.pdf')).toBe('application/pdf');
    expect(inboxMediaMimeType('0.Inbox/a.png')).toBe('image/png');
    expect(inboxMediaMimeType('0.Inbox/a.svg')).toBeNull();
    expect(isSupportedInboxMedia('0.Inbox/scan.pdf')).toBe(true);
    expect(maxHandwrittenUploadBytes('0.Inbox/scan.pdf')).toBe(
      25 * 1024 * 1024,
    );
    expect(maxHandwrittenUploadBytes('0.Inbox/photo.jpg')).toBe(
      10 * 1024 * 1024,
    );
  });

  it('validates inbox and handwritten paths and rejects traversal', () => {
    expect(isInboxImagePath('0.Inbox/photo.jpg')).toBe(true);
    expect(isInboxImagePath('0.Inbox/sub/photo.png')).toBe(true);
    expect(isInboxImagePath('0.Inbox/../1.Projects/a.jpg')).toBe(false);
    expect(isInboxImagePath('0.Inbox/.hidden.jpg')).toBe(false);
    expect(isInboxImagePath('1.Projects/photo.jpg')).toBe(false);
    expect(isInboxImagePath('0.Inbox/note.md')).toBe(false);
    expect(isInboxPdfPath('0.Inbox/scan.pdf')).toBe(true);
    expect(isInboxPdfPath('0.Inbox/sub/scan.PDF')).toBe(true);
    expect(isInboxPdfPath('0.Inbox/../scan.pdf')).toBe(false);
    expect(isInboxPdfPath('3.Resources/0.Raw/Books/book.pdf')).toBe(false);
    expect(isInboxMediaPath('0.Inbox/scan.pdf')).toBe(true);
    expect(isInboxMediaPath('0.Inbox/photo.jpg')).toBe(true);
    expect(isInboxMediaPath('3.Resources/0.Raw/Books/book.pdf')).toBe(false);

    expect(handwrittenFolderForDate('2026-12-26')).toBe(
      `${HANDWRITTEN_ROOT}/2026-12-26`,
    );
    expect(handwrittenNotePathForDate('2026-12-26')).toBe(
      `${HANDWRITTEN_ROOT}/2026-12-26/note.md`,
    );
    expect(handwrittenFolderForDate('2026-02-30')).toBeNull();

    expect(
      isHandwrittenNotePath('3.Resources/0.Raw/Handwritten/2026-12-26/note.md'),
    ).toBe(true);
    expect(
      isHandwrittenNotePath(
        '3.Resources/0.Raw/Handwritten/2026-12-26/other.md',
      ),
    ).toBe(false);
    expect(
      isHandwrittenNotePath('3.Resources/0.Raw/Books/Author/note.md'),
    ).toBe(false);

    expect(
      isHandwrittenImagePath('3.Resources/0.Raw/Handwritten/2026-12-26/p1.jpg'),
    ).toBe(true);
    expect(
      isHandwrittenImagePath('3.Resources/0.Raw/Books/Author/p1.jpg'),
    ).toBe(false);

    expect(isRawReadableImagePath('0.Inbox/a.webp')).toBe(true);
    expect(isRawReadableImagePath('0.Inbox/scan.pdf')).toBe(true);
    expect(
      isRawReadableImagePath('3.Resources/0.Raw/Handwritten/2026-12-26/p2.png'),
    ).toBe(true);
    expect(
      isRawReadableImagePath('3.Resources/0.Raw/Handwritten/2026-12-26/p2.pdf'),
    ).toBe(false);
    expect(isRawReadableImagePath('3.Resources/0.Raw/Books/a/cover.png')).toBe(
      false,
    );
    expect(isRawReadableImagePath('3.Resources/0.Raw/Books/a/book.pdf')).toBe(
      false,
    );
    expect(isRawReadableImagePath('Askesis/secret.png')).toBe(false);
  });

  it('validates inbox upload filenames and computes collision candidates', () => {
    expect(validateInboxUploadFilename('IMG_1042.jpg')).toBe('IMG_1042.jpg');
    expect(validateInboxUploadFilename('scan.PNG')).toBe('scan.PNG');
    expect(validateInboxUploadFilename('page.webp')).toBe('page.webp');
    expect(validateInboxUploadFilename('doc.pdf')).toBe('doc.pdf');
    expect(validateInboxUploadFilename('SCAN.PDF')).toBe('SCAN.PDF');
    expect(validateInboxUploadFilename('../evil.jpg')).toBeNull();
    expect(validateInboxUploadFilename('sub/photo.jpg')).toBeNull();
    expect(validateInboxUploadFilename('sub\\photo.jpg')).toBeNull();
    expect(validateInboxUploadFilename('.hidden.png')).toBeNull();
    expect(validateInboxUploadFilename('.png')).toBeNull();
    expect(validateInboxUploadFilename('.pdf')).toBeNull();
    expect(validateInboxUploadFilename('vector.svg')).toBeNull();
    expect(validateInboxUploadFilename('')).toBeNull();

    expect(inboxUploadCandidateName('photo.jpg', 1)).toBe('photo.jpg');
    expect(inboxUploadCandidateName('photo.jpg', 2)).toBe('photo-2.jpg');
    expect(inboxUploadCandidateName('my.note.png', 3)).toBe('my.note-3.png');
    expect(inboxUploadCandidateName('scan.pdf', 2)).toBe('scan-2.pdf');
  });

  it('normalizes page filenames sequentially', () => {
    expect(handwrittenPageFilename(0, '0.Inbox/IMG_001.JPEG')).toBe('p1.jpg');
    expect(handwrittenPageFilename(1, '0.Inbox/IMG_002.PNG')).toBe('p2.png');
    expect(handwrittenPageFilename(2, '0.Inbox/IMG_003.webp')).toBe('p3.webp');
    expect(handwrittenPageFilename(3, '0.Inbox/scan.pdf')).toBe('p4.png');
  });

  it('renders standard markdown image embeds that leave graph unresolved empty', () => {
    const distilled = makeNote(
      '1.Projects/Meetups/plan.md',
      '# Meetups Plan\n\nSome plan.\n',
    );
    const md = renderHandwrittenNote(
      {
        date: '2026-12-26',
        pages: ['p1.jpg', 'p2.png'],
        transcription: 'Morning ideas for Meetups.',
        distilled: [distilled.path],
      },
      [distilled],
    );
    expect(md).toContain(`type: "${HANDWRITTEN_TYPE}"`);
    expect(md).toContain('![Page 1](p1.jpg)');
    expect(md).toContain('![Page 2](p2.png)');
    expect(md).not.toContain('![[p1.jpg]]');

    const hwNote = makeNote(
      '3.Resources/0.Raw/Handwritten/2026-12-26/note.md',
      md,
    );
    const graph = buildVaultGraph([hwNote, distilled]);
    expect(graph.unresolved).toEqual([]);

    const summary = parseHandwrittenNote(
      hwNote,
      ['p2.png', 'p1.jpg'],
      [hwNote, distilled],
    );
    expect(summary).toEqual({
      id: '2026-12-26',
      date: '2026-12-26',
      folder: '3.Resources/0.Raw/Handwritten/2026-12-26',
      notePath: '3.Resources/0.Raw/Handwritten/2026-12-26/note.md',
      title: 'Handwritten Note — 2026-12-26',
      pages: [
        {
          name: 'p1.jpg',
          path: '3.Resources/0.Raw/Handwritten/2026-12-26/p1.jpg',
        },
        {
          name: 'p2.png',
          path: '3.Resources/0.Raw/Handwritten/2026-12-26/p2.png',
        },
      ],
      transcription: 'Morning ideas for Meetups.',
      distilledLinks: [
        {
          path: '1.Projects/Meetups/plan.md',
          title: 'Meetups Plan',
          exists: true,
        },
      ],
    });
  });

  it('allows handwritten note in concept from_notes while excluding it from chaptersOf', () => {
    const hwPath = '3.Resources/0.Raw/Handwritten/2026-12-26/note.md';
    const hwNote = makeNote(
      hwPath,
      renderHandwrittenNote({
        date: '2026-12-26',
        pages: ['p1.jpg'],
        transcription: 'Spaced repetition insight.',
      }),
    );
    const bookRaw = makeNote(
      '3.Resources/0.Raw/Books/Author/Book/chapters/01.md',
      '---\nraw_role: "chapter"\n---\n\n# Ch 1\n',
    );
    const concept = makeNote(
      '3.Resources/Concepts/Spaced Repetition.md',
      [
        '---',
        'title: "Spaced Repetition"',
        'type: "concept"',
        'core_assertions:',
        '  - "Spacing reviews strengthens recall"',
        'forbidden_buzzwords: []',
        'source_passages: []',
        'from_notes:',
        `  - "${hwPath}"`,
        '---',
        '',
        '# Spaced Repetition',
        '',
        'Summary.',
        '',
        '## From my reading notes',
        '',
        `- [[${hwPath.replace(/\.md$/, '')}|Handwritten Note — 2026-12-26]]`,
        '',
      ].join('\n'),
    );

    const report = checkReadingIntegrity([hwNote, bookRaw, concept]);
    expect(report.ok).toBe(true);
    expect(chaptersOf(concept, [hwNote, bookRaw, concept])).toEqual([]);

    const badConcept = makeNote(
      '3.Resources/Concepts/Bad.md',
      [
        '---',
        'title: "Bad"',
        'type: "concept"',
        'core_assertions:',
        '  - "Claim"',
        'forbidden_buzzwords: []',
        'source_passages: []',
        'from_notes:',
        `  - "${bookRaw.path}"`,
        '---',
        '',
        '# Bad',
        '',
      ].join('\n'),
    );
    const badReport = checkReadingIntegrity([hwNote, bookRaw, badConcept]);
    expect(badReport.ok).toBe(false);
    expect(badReport.issues[0]?.kind).toBe('broken_from_note');
  });
});
