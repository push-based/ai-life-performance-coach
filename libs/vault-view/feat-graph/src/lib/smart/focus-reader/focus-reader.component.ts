import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { GraphStore } from '@ai-coach/vault-view-data-access';
import {
  EyebrowAtomComponent,
  NoteLinksMoleculeComponent,
  PagerMoleculeComponent,
  StatusPillAtomComponent,
} from '@ai-coach/vault-view-ui';
import {
  chapterFillOf,
  distillMarkLabel,
  fillOfNode,
  GRAPH_CHAPTER_STATE_LABEL,
  GRAPH_MARK_FILL,
  splitPageSummary,
} from '@ai-coach/vault-view-util';
import { PassageEditorSmartComponent } from '../passage-editor/passage-editor.component.js';
import { SummaryEditorCompositeComponent } from '../../composite/summary-editor/summary-editor.component.js';

@Component({
  selector: 'vault-focus-reader-smart',
  imports: [
    EyebrowAtomComponent,
    NoteLinksMoleculeComponent,
    PagerMoleculeComponent,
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

  constructor() {
    effect(() => {
      if (!this.store.focusPage()) {
        this.hintOpen.set(false);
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
    return {
      chapter,
      page,
      pages: distill.pages,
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
      hasPrev: Boolean(this.store.adjacentPage(chapter.id, page.page, -1)),
      hasNext: Boolean(this.store.adjacentPage(chapter.id, page.page, 1)),
      obsidianNotePath: `${chapter.id.replace(/\.md$/, '')}#Page ${page.page}`,
    };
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

  public pageFill(mark: string): string {
    return GRAPH_MARK_FILL[mark] ?? 'var(--untouched)';
  }

  public selectFocusPage(chapterId: string, page: number): void {
    this.store.openFocus(chapterId, page);
  }

  public onHintToggle(ev: Event): void {
    const state = (ev as ToggleEvent).newState;
    this.hintOpen.set(state === 'open');
  }
}
