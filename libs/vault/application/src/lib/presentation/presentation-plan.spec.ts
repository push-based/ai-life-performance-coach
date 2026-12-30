import {
  type FrontmatterParser,
  historyOf,
  renderPresentationIndex,
  renderSlideNote,
  VaultTree,
} from '@askesis/vault-domain';
import { planSession } from '../climb/record-session.js';
import type { NoteStore } from '../ports/note-store.js';
import { listRaw } from '../reading/convert-units.js';
import { setFrontmatter } from '../shared/frontmatter.js';
import { applyNoteWrites } from '../vault/helpers.js';
import { writeViewGraph } from '../vault/view-graph.js';
import {
  exportPresentationSlides,
  listPresentations,
  planCreatePresentation,
  planUpsertSlide,
} from './presentation-plan.js';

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
    } else if (raw.startsWith('[') && raw.endsWith(']')) {
      data[m[1]] = raw
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^"(.*)"$/, '$1'))
        .filter(Boolean);
    } else if (/^\d+$/.test(raw)) {
      data[m[1]] = Number(raw);
    } else {
      data[m[1]] = raw.replace(/^"(.*)"$/, '$1');
    }
  }
  return { data, content: content.slice(end + 4) };
};

const digest = (text: string) => {
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = (Math.imul(31, h) + text.charCodeAt(i)) | 0;
  }
  return Math.abs(h).toString(16).padStart(12, '0');
};

function makeFixture() {
  const rawArticle = '---\ntitle: "Raw Article"\n---\n# Raw Article\n';
  const conceptA =
    '---\ntitle: "Spacing"\ntype: "concept"\nfrom_notes:\n  - "3.Resources/0.Raw/Article.md"\n---\n# Spacing\n';
  const conceptB =
    '---\ntitle: "Retrieval"\ntype: "concept"\n---\n# Retrieval\n';
  const presIndex = renderPresentationIndex(
    {
      title: 'Stop Chatting',
      status: 'draft',
      from_concepts: ['3.Resources/Concepts/Spacing.md'],
    },
    '2026-12-30',
  );
  const slide1 = renderSlideNote(
    {
      title: 'The Hook',
      slide_of: '1.Projects/Conf/Stop Chatting/index.md',
      order: 1,
      phase: 'Problem',
      status: 'ready',
      slide_type: 'STATEMENT',
      from_concepts: ['3.Resources/Concepts/Retrieval.md'],
      personal_note: 'Chatting with docs wastes tokens and misses structure.',
      speaker_notes: 'Pause for two seconds after the headline.',
      slide_prompt: 'STATEMENT slide: Stop chatting with your docs',
    },
    '2026-12-30',
  );
  const slide2 = renderSlideNote(
    {
      title: 'Empty Idea',
      slide_of: '1.Projects/Conf/Stop Chatting/index.md',
      order: 2,
      phase: 'Solution',
      status: 'idea',
    },
    '2026-12-30',
  );
  const rawSlide = renderSlideNote(
    {
      title: 'Slide in Raw',
      order: 1,
      status: 'idea',
    },
    '2026-12-30',
  );

  const tree = new VaultTree(
    [
      { path: '3.Resources', kind: 'dir' },
      { path: '3.Resources/0.Raw', kind: 'dir' },
      {
        path: '3.Resources/0.Raw/Article.md',
        kind: 'file',
        text: rawArticle,
      },
      {
        path: '3.Resources/0.Raw/SlideInRaw.md',
        kind: 'file',
        text: rawSlide,
      },
      { path: '3.Resources/Concepts', kind: 'dir' },
      {
        path: '3.Resources/Concepts/Spacing.md',
        kind: 'file',
        text: conceptA,
      },
      {
        path: '3.Resources/Concepts/Retrieval.md',
        kind: 'file',
        text: conceptB,
      },
      { path: '1.Projects', kind: 'dir' },
      { path: '1.Projects/Conf', kind: 'dir' },
      {
        path: '1.Projects/Conf/Conf.md',
        kind: 'file',
        text: '---\ntitle: "Conf"\nstatus: in-progress\n---\n# Conf\n',
      },
      { path: '1.Projects/Conf/Stop Chatting', kind: 'dir' },
      {
        path: '1.Projects/Conf/Stop Chatting/index.md',
        kind: 'file',
        text: presIndex,
      },
      {
        path: '1.Projects/Conf/Stop Chatting/01-the-hook.md',
        kind: 'file',
        text: slide1,
      },
      {
        path: '1.Projects/Conf/Stop Chatting/02-empty-idea.md',
        kind: 'file',
        text: slide2,
      },
    ],
    parse,
  );
  return { tree, notes: tree.notes() };
}

describe('presentation-plan', () => {
  it('lists presentations with slide counts and aggregated sources', () => {
    const { notes } = makeFixture();
    const list = listPresentations(notes);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      path: '1.Projects/Conf/Stop Chatting/index.md',
      title: 'Stop Chatting',
      status: 'draft',
      folder: '1.Projects/Conf/Stop Chatting',
      slideCount: 2,
      slidesIdea: 1,
      slidesPrompted: 0,
      slidesReady: 1,
      sourceConcepts: [
        '3.Resources/Concepts/Retrieval.md',
        '3.Resources/Concepts/Spacing.md',
      ],
      sourceRawNotes: ['3.Resources/0.Raw/Article.md'],
    });
  });

  it('plans creating a presentation with initial slide skeletons and validates collisions/paths', () => {
    const { tree, notes } = makeFixture();
    const plan = planCreatePresentation(
      tree,
      notes,
      {
        title: 'Clean Architecture Talk',
        from_concepts: ['3.Resources/Concepts/Spacing.md'],
        slides: [
          {
            title: 'Opening Hook',
            phase: 'Intro',
            personal_note: 'Start with a concrete failure mode.',
          },
        ],
      },
      '2026-12-30',
    );
    expect(plan.errors).toEqual([]);
    expect(plan.path).toBe(
      '2.Areas/Public Speaking/Clean Architecture Talk/index.md',
    );
    expect(plan.slidePaths).toEqual([
      '2.Areas/Public Speaking/Clean Architecture Talk/01-opening-hook.md',
    ]);
    expect(plan.created).toHaveLength(2);

    const bad = planCreatePresentation(
      tree,
      notes,
      {
        title: 'Stop Chatting',
        folder: '1.Projects/Conf',
        from_concepts: ['3.Resources/Concepts/Missing.md'],
      },
      '2026-12-30',
    );
    expect(bad.errors).toContain(
      '1.Projects/Conf/Stop Chatting/index.md already exists',
    );
    expect(bad.errors).toContain(
      'from_concepts: no note 3.Resources/Concepts/Missing.md',
    );

    const traversal = planCreatePresentation(
      tree,
      notes,
      { title: 'Escape', folder: '../outside' },
      '2026-12-30',
    );
    expect(traversal.errors).toContain('../outside is outside the vault');
  });

  it('upserts slides preserving existing sections and enforces FR-002 via applyNoteWrites', async () => {
    const { tree, notes } = makeFixture();
    const store = {
      writeText: async () => undefined,
      readText: async () => '',
      exists: async () => false,
    } as unknown as NoteStore;

    const blockedPlan = planUpsertSlide(
      tree,
      notes,
      {
        presentation: 'Stop Chatting',
        path: '1.Projects/Conf/Stop Chatting/02-empty-idea.md',
        status: 'prompted',
        slide_prompt: 'Try to bypass personal note.',
      },
      '2026-12-30',
    );
    const blockedOutcome = await applyNoteWrites(
      { store, digest, frontmatter: parse },
      blockedPlan,
      false,
    );
    expect(blockedOutcome.executed).toBe(false);
    expect(
      blockedOutcome.errors.some((e) => e.includes('## Personal Note')),
    ).toBe(true);

    const validPlan = planUpsertSlide(
      tree,
      notes,
      {
        presentation: 'Stop Chatting',
        path: '1.Projects/Conf/Stop Chatting/01-the-hook.md',
        speaker_notes: 'Updated speaker note.',
      },
      '2026-12-30',
    );
    const validOutcome = await applyNoteWrites(
      { store, digest, frontmatter: parse },
      validPlan,
      false,
    );
    expect(validOutcome.errors).toEqual([]);
    expect(
      validPlan.writes['1.Projects/Conf/Stop Chatting/01-the-hook.md'],
    ).toContain('Chatting with docs wastes tokens and misses structure.');
    expect(
      validPlan.writes['1.Projects/Conf/Stop Chatting/01-the-hook.md'],
    ).toContain('Updated speaker note.');
    expect(
      validPlan.writes['1.Projects/Conf/Stop Chatting/01-the-hook.md'],
    ).toContain('STATEMENT slide: Stop chatting with your docs');
  });

  it('exports presentation slides in deterministic order with bundleMarkdown', () => {
    const { notes } = makeFixture();
    const exported = exportPresentationSlides(notes, 'Stop Chatting');
    expect('error' in exported).toBe(false);
    if ('error' in exported) return;
    expect(exported.slides.map((s) => s.order)).toEqual([1, 2]);
    expect(exported.slides[0].personalNote).toContain('wastes tokens');
    expect(exported.slides[0].speakerNotes).toContain('Pause for two seconds');
    expect(exported.slides[0].slidePrompt).toContain('STATEMENT slide');
    expect(exported.bundleMarkdown).toContain('# Stop Chatting');
    expect(exported.bundleMarkdown).toContain('## Slide 01: The Hook');
  });

  it('allows slide and expression statuses in setFrontmatter and rejects invalid ones', () => {
    const { tree, notes } = makeFixture();
    const okSlide = setFrontmatter(
      tree,
      notes,
      '1.Projects/Conf/Stop Chatting/01-the-hook.md',
      { status: 'prompted' },
    );
    expect(okSlide.errors).toEqual([]);

    const badSlide = setFrontmatter(
      tree,
      notes,
      '1.Projects/Conf/Stop Chatting/01-the-hook.md',
      { status: 'todo' },
    );
    expect(badSlide.errors).toEqual([
      'status "todo" is not one of idea, prompted, ready',
    ]);

    const okPres = setFrontmatter(
      tree,
      notes,
      '1.Projects/Conf/Stop Chatting/index.md',
      { status: 'published' },
    );
    expect(okPres.errors).toEqual([]);
  });

  it('enforces guardrails: slides excluded from listRaw and planSession', () => {
    const { tree, notes } = makeFixture();
    expect(listRaw(tree, notes).map((r) => r.path)).toEqual([
      '3.Resources/0.Raw/Article.md',
    ]);

    const session = planSession(
      {
        tier: 1,
        date: '2026-12-30',
        items: [
          {
            note: '3.Resources/0.Raw/SlideInRaw.md',
            challenge: 'Test',
            answer: 'Ans',
            verdict: 'pass',
            next_review: '2027-01-05',
          },
        ],
      },
      {
        tree,
        notes,
        sessions: [],
        now: new Date('2026-12-30T12:00:00Z'),
        newSessionId: () => '2026-12-30-01',
        newCoachId: () => 'ask-slide1',
        exists: (rel) => tree.exists(rel),
      },
    );
    expect(session.errors.some((e) => e.includes('slide note'))).toBe(true);
  });

  it('emits presentation hub, folded slides, progress counts, and aggregated lineage in view-graph', async () => {
    const { notes } = makeFixture();
    let written = '';
    const store = {
      replaceText: async (_path: string, text: string) => {
        written = text;
      },
    } as unknown as NoteStore;
    const graph = await writeViewGraph(
      {
        root: '/vault',
        notesWithHistory: async () => ({
          notes: notes.map((n) => ({
            ...n,
            history: historyOf(new Map(), null),
          })),
          invalidSessions: [],
        }),
      },
      store,
      new Date('2026-12-30T12:00:00Z'),
    );
    expect(written.length).toBeGreaterThan(0);

    const presNode = graph.nodes.find(
      (n) => n.id === '1.Projects/Conf/Stop Chatting/index.md',
    )!;
    expect(presNode.expression).toBe(true);
    expect(presNode.expressionKind).toBe('presentation');
    expect(presNode.project).toBe(false);
    expect(presNode.slideCount).toBe(2);
    expect(presNode.slidesPrompted).toBe(1);
    expect(presNode.slidesReady).toBe(1);
    expect(presNode.sourceConcepts).toEqual([
      '3.Resources/Concepts/Retrieval.md',
      '3.Resources/Concepts/Spacing.md',
    ]);
    expect(presNode.sourceRawNotes).toEqual(['3.Resources/0.Raw/Article.md']);

    const slideNode = graph.nodes.find(
      (n) => n.id === '1.Projects/Conf/Stop Chatting/01-the-hook.md',
    )!;
    expect(slideNode.slide).toBe(true);
    expect(slideNode.project).toBe(false);
    expect(slideNode.raw).toBe(false);
    expect(slideNode.presentation).toBe(presNode.id);
    expect(slideNode.slideOrder).toBe(1);
    expect(slideNode.slidePhase).toBe('Problem');
    expect(slideNode.slideStatus).toBe('ready');
    expect(slideNode.hasPersonalNote).toBe(true);
    expect(slideNode.sourceConcepts).toEqual([
      '3.Resources/Concepts/Retrieval.md',
    ]);

    const conceptNode = graph.nodes.find(
      (n) => n.id === '3.Resources/Concepts/Retrieval.md',
    )!;
    expect(conceptNode.expressionsFrom).toEqual([presNode.id]);
  });
});
