import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import {
  GraphStore,
  type GraphNodeDto,
} from '@ai-coach/vault-view-data-access';
import {
  ButtonAtomComponent,
  EntityListMoleculeComponent,
  EyebrowAtomComponent,
  NoteLinksMoleculeComponent,
  PagerMoleculeComponent,
  ProgressGridMoleculeComponent,
  StatusPillAtomComponent,
  type EntityListItem,
  type ProgressGridCell,
} from '@ai-coach/vault-view-ui';
import {
  chapterFillOf,
  climbNoteHref,
  distillMarkLabel,
  fillOfNode,
  GRAPH_CHAPTER_STATE_LABEL,
  GRAPH_MARK_FILL,
  GRAPH_MASTERY,
  GRAPH_MASTERY_RING,
  labelOf,
  pluralize,
  splitPageSummary,
  stripWikilinks,
} from '@ai-coach/vault-view-util';
import { PassageEditorSmartComponent } from '../passage-editor/passage-editor.component.js';
import { SummaryEditorCompositeComponent } from '../../composite/summary-editor/summary-editor.component.js';

@Component({
  selector: 'vault-focus-reader-smart',
  imports: [
    ButtonAtomComponent,
    EntityListMoleculeComponent,
    EyebrowAtomComponent,
    NoteLinksMoleculeComponent,
    PagerMoleculeComponent,
    ProgressGridMoleculeComponent,
    StatusPillAtomComponent,
    PassageEditorSmartComponent,
    SummaryEditorCompositeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './focus-reader.component.html',
  styleUrl: './focus-reader.component.css',
})
export class FocusReaderSmartComponent {
  public readonly store = inject(GraphStore);
  public readonly hintOpen = signal(false);
  public readonly peekedConceptId = signal<string | null>(null);
  public readonly peekBody = signal<string | null>(null);
  public readonly peekLoading = signal(false);

  constructor() {
    effect(() => {
      if (!this.store.focusPage()) {
        this.hintOpen.set(false);
        this.peekedConceptId.set(null);
        this.peekBody.set(null);
      }
    });
  }

  public readonly focusInfo = computed(() => {
    const f = this.store.focusPage();
    if (!f) return null;
    const chapter = this.store.byId().get(f.chapterId);
    const distill = chapter?.distill;
    if (!chapter || !distill?.pages.length) return null;
    const page =
      distill.pages.find((x) => x.page === f.page) ?? distill.pages[0];
    const pageIndex = distill.pages.findIndex((x) => x.page === page.page);
    const book = chapter.book ? this.store.byId().get(chapter.book) : null;
    const textPages = distill.pages.filter((x) => !x.empty);
    const cached = this.store.cachedPage(chapter.id, page.page);
    const pageSummary = cached ? splitPageSummary(cached.text) : null;
    const chapterSummary = cached?.chapterSummary ?? null;
    const concepts = this.store.conceptsForChapter(chapter.id);
    const bookConceptCount = book
      ? (this.store.conceptsByBook().get(book.id)?.length ?? 0)
      : 0;
    const pageCells: ProgressGridCell[] = distill.pages.map((p) => ({
      id: String(p.page),
      label: String(p.page),
      title: `Page ${p.page}`,
      background: GRAPH_MARK_FILL[p.mark] ?? 'var(--untouched)',
      tone: p.empty ? 'empty' : p.mark === 'none' ? 'untouched' : 'filled',
      marked: p.summary,
      selected: p.page === page.page,
    }));
    const conceptItems: EntityListItem[] = concepts.map((c) => ({
      id: c.id,
      title: c.title,
      color: fillOfNode(c),
      shape: 'diamond',
      badgeLabel: labelOf(GRAPH_MASTERY, c.mastery),
      badgeColor: GRAPH_MASTERY_RING[c.mastery] ?? 'var(--muted)',
    }));
    const emptyConceptsText =
      bookConceptCount > 0
        ? `No concepts cite this chapter yet (${pluralize(bookConceptCount, 'concept')} in this book).`
        : 'No concepts cite this chapter yet.';
    return {
      chapter,
      page,
      pages: distill.pages,
      pageCells,
      pageIndex,
      pageContextKey: `${chapter.id}#${page.page}`,
      vaultName: this.store.graph()?.vaultName ?? '',
      bookTitle: book?.title ?? 'Book',
      chapterFill: chapterFillOf(chapter) ?? fillOfNode(chapter),
      markLabel: distillMarkLabel(page.mark, page.empty),
      markColor: page.empty
        ? 'var(--muted)'
        : (GRAPH_MARK_FILL[page.mark] ?? 'var(--untouched)'),
      stateLabel: GRAPH_CHAPTER_STATE_LABEL[distill.state] ?? distill.state,
      textPagesCount: textPages.length,
      boldCount: textPages.filter((x) => x.mark !== 'none').length,
      highlightCount: textPages.filter((x) => x.mark === 'highlight').length,
      summaryCount: textPages.filter((x) => x.summary).length,
      pageSummary,
      hasPageSummary: Boolean(pageSummary ?? page.summary),
      chapterSummary,
      hasChapterSummary: Boolean(chapterSummary),
      conceptItems,
      emptyConceptsText,
      hasPrev: Boolean(this.store.adjacentPage(chapter.id, page.page, -1)),
      hasNext: Boolean(this.store.adjacentPage(chapter.id, page.page, 1)),
      obsidianNotePath: `${chapter.id.replace(/\.md$/, '')}#Page ${page.page}`,
    };
  });

  public readonly peekedConcept = computed<GraphNodeDto | null>(() => {
    const id = this.peekedConceptId();
    return id ? (this.store.byId().get(id) ?? null) : null;
  });

  public readonly peekClimbHref = computed(() => {
    const c = this.peekedConcept();
    return c ? climbNoteHref(c.id) : null;
  });

  public readonly savePageSummary = (text: string): Promise<boolean> => {
    const f = this.store.focusPage();
    if (!f) return Promise.resolve(false);
    return this.store.savePageSummary(f.chapterId, f.page, text);
  };

  public readonly saveChapterSummary = (text: string): Promise<boolean> => {
    const f = this.store.focusPage();
    if (!f) return Promise.resolve(false);
    return this.store.saveChapterSummary(f.chapterId, text);
  };

  public onSelectPageCell(chapterId: string, cellId: string): void {
    const page = Number(cellId);
    if (Number.isFinite(page)) this.store.openFocus(chapterId, page);
  }

  public async onSelectConcept(conceptId: string): Promise<void> {
    if (this.peekedConceptId() === conceptId) {
      this.closePeek();
      return;
    }
    this.peekedConceptId.set(conceptId);
    this.peekBody.set(null);
    this.peekLoading.set(true);
    const body = await this.store.fetchNoteBody(conceptId);
    if (this.peekedConceptId() === conceptId) {
      const cleaned = body?.text ? stripWikilinks(body.text).trim() : '';
      this.peekBody.set(cleaned || null);
      this.peekLoading.set(false);
    }
  }

  public closePeek(): void {
    this.peekedConceptId.set(null);
    this.peekBody.set(null);
    this.peekLoading.set(false);
  }

  public openConceptInGraph(conceptId: string): void {
    this.closePeek();
    this.store.closeFocus();
    this.store.select(conceptId);
  }

  public onHintToggle(ev: Event): void {
    const state = (ev as ToggleEvent).newState;
    this.hintOpen.set(state === 'open');
  }
}
