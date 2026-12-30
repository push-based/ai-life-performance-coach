import type { FrontmatterParser } from '../note/md.js';
import { noteFromContent } from '../note/note.js';
import {
  DEFAULT_PRESENTATION_FOLDER,
  extractSectionBody,
  hasNonEmptySection,
  hasPersonalNote,
  hasSlidePrompt,
  isPresentationNote,
  isSlideStatus,
  presentationSourcesOf,
  renderPresentationIndex,
  renderSlideNote,
  SLIDE_STATUSES,
  SLIDE_TYPE,
  slideOf,
  slidesOfPresentation,
  slideWriteProblems,
} from './presentation.js';

const parse: FrontmatterParser = (content) => {
  const end = content.indexOf('\n---', 4);
  if (end < 0) return { data: {}, content };
  const data: Record<string, unknown> = {};
  const lines = content.slice(4, end).split('\n');
  let listKey: string | null = null;
  for (const line of lines) {
    if (!line.trim()) continue;
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && listKey) {
      const val = item[1].trim().replace(/^"(.*)"$/, '$1');
      (data[listKey] as string[]).push(val);
      continue;
    }
    listKey = null;
    const m = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!m) throw new Error(`bad yaml: ${line}`);
    const raw = m[2].trim();
    if (raw === '') {
      data[m[1]] = [];
      listKey = m[1];
    } else if (raw === '[]') {
      data[m[1]] = [];
    } else if (/^\d+$/.test(raw)) {
      data[m[1]] = Number(raw);
    } else {
      data[m[1]] = raw.replace(/^"(.*)"$/, '$1');
    }
  }
  return { data, content: content.slice(end + 4) };
};

describe('presentation domain helpers', () => {
  it('validates slide statuses and presentation notes', () => {
    expect(SLIDE_STATUSES).toEqual(['idea', 'prompted', 'ready']);
    expect(DEFAULT_PRESENTATION_FOLDER).toBe('2.Areas/Public Speaking');
    expect(isSlideStatus('idea')).toBe(true);
    expect(isSlideStatus('prompted')).toBe(true);
    expect(isSlideStatus('ready')).toBe(true);
    expect(isSlideStatus('draft')).toBe(false);
    expect(isSlideStatus(null)).toBe(false);

    const pres = noteFromContent(
      '2.Areas/Public Speaking/Talk/index.md',
      renderPresentationIndex({ title: 'Talk' }, '2026-12-30'),
      parse,
    );
    const blog = noteFromContent(
      '2.Areas/Writing/Post.md',
      '---\ntype: expression\nexpression_kind: blog\n---\n# Post\n',
      parse,
    );
    expect(isPresentationNote(pres)).toBe(true);
    expect(isPresentationNote(blog)).toBe(false);
  });

  it('extracts and checks sections case-insensitively and strips HTML comments', () => {
    const body = [
      '# Slide 1',
      '',
      '## personal note',
      '',
      '<!-- placeholder -->',
      '   ',
      '## Speaker Notes',
      '',
      'Say this aloud.',
      '',
      '## Slide Prompt',
      '',
      '### Subheading inside prompt',
      'Build a diagram.',
      '',
      '## Sources',
      '',
      '- [[3.Resources/Concepts/A]]',
    ].join('\n');

    expect(extractSectionBody(body, 'Personal Note')).toBe(
      '<!-- placeholder -->',
    );
    expect(hasPersonalNote(body)).toBe(false);
    expect(hasNonEmptySection(body, 'Speaker Notes')).toBe(true);
    expect(extractSectionBody(body, 'Slide Prompt')).toBe(
      '### Subheading inside prompt\nBuild a diagram.',
    );
    expect(hasSlidePrompt(body)).toBe(true);
    expect(extractSectionBody(body, 'Missing')).toBeNull();
  });

  it('forces slide notes out of concept, raw, rawRole, and expression', () => {
    const slide = noteFromContent(
      '3.Resources/0.Raw/Talk/01-hook.md',
      renderSlideNote(
        {
          title: 'Hook',
          order: 1,
          phase: 'Intro',
          status: 'idea',
          personal_note: 'My angle on the problem.',
        },
        '2026-12-30',
      ),
      parse,
    );

    expect(slide.slide).toBe(true);
    expect(slide.slideStatus).toBe('idea');
    expect(slide.slideOrder).toBe(1);
    expect(slide.slidePhase).toBe('Intro');
    expect(slide.hasPersonalNote).toBe(true);
    expect(slide.concept).toBe(false);
    expect(slide.raw).toBe(false);
    expect(slide.rawRole).toBeNull();
    expect(slide.expression).toBe(false);
  });

  it('parses slideOf frontmatter fields and reports problems', () => {
    const valid = noteFromContent(
      '2.Areas/Public Speaking/Talk/01-hook.md',
      '---\ntype: slide\nslide_of: "2.Areas/Public Speaking/Talk/index.md"\norder: 2\nphase: "Problem"\nstatus: prompted\nslide_type: "STATEMENT"\nfrom_concepts:\n  - "3.Resources/Concepts/A.md"\n---\n# Hook\n\n## Personal Note\n\nMy thought.\n',
      parse,
    );
    expect(slideOf(valid)).toEqual({
      fields: {
        slideOf: '2.Areas/Public Speaking/Talk/index.md',
        order: 2,
        phase: 'Problem',
        status: 'prompted',
        slideType: 'STATEMENT',
        fromConcepts: ['3.Resources/Concepts/A.md'],
        fromNotes: [],
      },
      problems: [],
    });

    const invalid = noteFromContent(
      '2.Areas/Public Speaking/Talk/02-bad.md',
      '---\ntype: slide\nstatus: published\norder: nope\n---\n# Bad\n',
      parse,
    );
    const parsed = slideOf(invalid);
    expect(parsed?.problems).toEqual([
      'order must be a finite number',
      'status must be one of idea, prompted, ready',
    ]);
  });

  it('enforces universal FR-002 personal-note gate on all slides including PHASE and END', () => {
    const path = '2.Areas/Public Speaking/Talk/01-phase.md';
    const ideaEmpty = [
      '---',
      `type: ${SLIDE_TYPE}`,
      'status: idea',
      'slide_type: "PHASE"',
      '---',
      '# Phase 1',
      '',
      '## Personal Note',
      '',
    ].join('\n');
    expect(slideWriteProblems(path, null, ideaEmpty, parse)).toEqual([]);

    const promptedEmpty = ideaEmpty.replace('status: idea', 'status: prompted');
    expect(slideWriteProblems(path, ideaEmpty, promptedEmpty, parse)).toEqual([
      `${path}: slides require a non-empty ## Personal Note before setting status to prompted/ready or writing a ## Slide Prompt`,
    ]);

    const endSlideWithPrompt = [
      '---',
      `type: ${SLIDE_TYPE}`,
      'status: idea',
      'slide_type: "END"',
      '---',
      '# Thank You',
      '',
      '## Personal Note',
      '',
      '<!-- TODO -->',
      '',
      '## Slide Prompt',
      '',
      'END card with QR code.',
    ].join('\n');
    expect(slideWriteProblems(path, null, endSlideWithPrompt, parse)).toEqual([
      `${path}: slides require a non-empty ## Personal Note before setting status to prompted/ready or writing a ## Slide Prompt`,
    ]);

    const promptedWithNote = [
      '---',
      `type: ${SLIDE_TYPE}`,
      'status: prompted',
      'slide_type: "PHASE"',
      '---',
      '# Phase 1',
      '',
      '## Personal Note',
      '',
      'Pivot from symptoms to root cause.',
      '',
      '## Slide Prompt',
      '',
      'PHASE divider.',
    ].join('\n');
    expect(
      slideWriteProblems(path, ideaEmpty, promptedWithNote, parse),
    ).toEqual([]);
  });

  it('resolves slidesOfPresentation with explicit slideOf precedence and folder fallback', () => {
    const presA = noteFromContent(
      '2.Areas/Public Speaking/TalkA/index.md',
      renderPresentationIndex({ title: 'Talk A' }, '2026-12-30'),
      parse,
    );
    const presB = noteFromContent(
      '2.Areas/Public Speaking/TalkB/index.md',
      renderPresentationIndex({ title: 'Talk B' }, '2026-12-30'),
      parse,
    );
    const slide2 = noteFromContent(
      '2.Areas/Public Speaking/TalkA/02-body.md',
      renderSlideNote({ title: 'Body', order: 2 }, '2026-12-30'),
      parse,
    );
    const slide1 = noteFromContent(
      '2.Areas/Public Speaking/TalkA/01-hook.md',
      renderSlideNote({ title: 'Hook', order: 1 }, '2026-12-30'),
      parse,
    );
    const reassigned = noteFromContent(
      '2.Areas/Public Speaking/TalkA/03-other.md',
      renderSlideNote(
        {
          title: 'Reassigned',
          order: 3,
          slide_of: '2.Areas/Public Speaking/TalkB/index.md',
        },
        '2026-12-30',
      ),
      parse,
    );
    const externalWiki = noteFromContent(
      '1.Projects/Conf/extra-slide.md',
      renderSlideNote(
        {
          title: 'External',
          order: 4,
          slide_of: '[[2.Areas/Public Speaking/TalkA/index]]',
        },
        '2026-12-30',
      ),
      parse,
    );
    const notes = [presA, presB, slide2, slide1, reassigned, externalWiki];

    expect(slidesOfPresentation(presA, notes).map((n) => n.path)).toEqual([
      slide1.path,
      slide2.path,
      externalWiki.path,
    ]);
    expect(slidesOfPresentation(presB, notes).map((n) => n.path)).toEqual([
      reassigned.path,
    ]);
  });

  it('aggregates presentationSourcesOf across presentation index and child slides', () => {
    const raw1 = noteFromContent(
      '3.Resources/0.Raw/Book/ch1.md',
      '---\nraw_role: chapter\n---\n# Ch 1\n',
      parse,
    );
    const raw2 = noteFromContent(
      '3.Resources/0.Raw/Article.md',
      '# Article\n',
      parse,
    );
    const conceptA = noteFromContent(
      '3.Resources/Concepts/A.md',
      `---\ntype: concept\nfrom_notes:\n  - "${raw1.path}"\n---\n# A\n`,
      parse,
    );
    const conceptB = noteFromContent(
      '3.Resources/Concepts/B.md',
      '---\ntype: concept\n---\n# B\n',
      parse,
    );
    const pres = noteFromContent(
      '2.Areas/Public Speaking/Talk/index.md',
      renderPresentationIndex(
        {
          title: 'Talk',
          from_concepts: [conceptA.path],
        },
        '2026-12-30',
        [conceptA],
      ),
      parse,
    );
    const slide = noteFromContent(
      '2.Areas/Public Speaking/Talk/01-hook.md',
      renderSlideNote(
        {
          title: 'Hook',
          order: 1,
          from_concepts: [conceptB.path],
          from_notes: [raw2.path],
          personal_note: 'My note',
        },
        '2026-12-30',
        [conceptB, raw2],
      ),
      parse,
    );
    const notes = [raw1, raw2, conceptA, conceptB, pres, slide];

    expect(presentationSourcesOf(pres, [slide], notes)).toEqual({
      sourceConcepts: [conceptA.path, conceptB.path],
      directSourceRawNotes: [raw2.path],
      sourceRawNotes: [raw2.path, raw1.path],
    });
  });
});
