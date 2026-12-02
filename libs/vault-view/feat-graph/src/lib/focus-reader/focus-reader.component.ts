import { Component, computed, inject } from '@angular/core';
import { GraphStore } from '@ai-coach/vault-view-data-access';
import {
  EyebrowComponent,
  NoteLinksComponent,
  PagerComponent,
  StatusPillComponent,
} from '@ai-coach/vault-view-ui';
import {
  chapterFillOf,
  distillMarkLabel,
  fillOfNode,
  GRAPH_CHAPTER_STATE_LABEL,
  GRAPH_MARK_FILL,
} from '@ai-coach/vault-view-util';
import { PassageEditorComponent } from '../passage-editor/passage-editor.component.js';
import { SummaryEditorComponent } from '../summary-editor/summary-editor.component.js';

@Component({
  selector: 'vault-focus-reader',
  imports: [
    EyebrowComponent,
    NoteLinksComponent,
    PagerComponent,
    StatusPillComponent,
    PassageEditorComponent,
    SummaryEditorComponent,
  ],
  template: `
    @if (focusInfo(); as info) {
      <div class="focus-backdrop" (click)="store.closeFocus()"></div>
      <div
        class="focus-panel glass"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="info.chapter.title + ', page ' + info.page.page"
      >
        <div class="focus-head">
          <div class="head-meta">
            <vault-eyebrow
              [label]="info.bookTitle"
              [color]="info.chapterFill"
            />
            <h2>{{ info.chapter.title }}</h2>
          </div>
          <div class="spacer"></div>
          <vault-note-links
            variant="button"
            [vaultName]="info.vaultName"
            [notePath]="info.obsidianNotePath"
            obsidianLabel="Obsidian"
          />
          <button
            type="button"
            class="icon-btn"
            title="Close (Esc)"
            aria-label="Close"
            (click)="store.closeFocus()"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div class="focus-body">
          <main class="focus-main">
            <div class="focus-page-title">
              <span>Page {{ info.page.page }}</span>
              <vault-status-pill
                [label]="info.markLabel"
                [color]="info.markColor"
              />
            </div>
            <vault-passage-editor
              [chapterId]="info.chapter.id"
              [page]="info.page.page"
              [large]="true"
            />
          </main>

          <aside class="focus-side">
            <section>
              <h3>Pages</h3>
              <div class="cells pages">
                @for (p of info.pages; track p.page) {
                  <button
                    type="button"
                    class="cell"
                    [class.empty]="p.empty"
                    [class.summ]="p.summary"
                    [class.sel]="p.page === info.page.page"
                    [style.background]="
                      p.empty ? 'transparent' : pageFill(p.mark)
                    "
                    (click)="selectFocusPage(info.chapter.id, p.page)"
                  >
                    {{ p.page }}
                  </button>
                }
              </div>
              <vault-pager
                class="focus-pager"
                [label]="
                  'Page ' + (info.pageIndex + 1) + ' of ' + info.pages.length
                "
                [hasPrev]="info.hasPrev"
                [hasNext]="info.hasNext"
                (prev)="store.stepFocusPage(-1)"
                (next)="store.stepFocusPage(1)"
              />
            </section>

            <section>
              <h3>This chapter</h3>
              <dl class="rows">
                <dt>Pages bolded</dt>
                <dd>{{ info.boldCount }} of {{ info.textPagesCount }}</dd>
                <dt>Highlighted</dt>
                <dd>{{ info.highlightCount }}</dd>
                <dt>Page summaries</dt>
                <dd>{{ info.summaryCount }}</dd>
                <dt>State</dt>
                <dd>
                  <vault-status-pill
                    [label]="info.stateLabel"
                    [color]="info.chapterFill"
                  />
                </dd>
              </dl>
            </section>

            <section>
              <vault-summary-editor
                title="Chapter summary"
                hint="The whole chapter in your own words. Writing it completes the chapter."
                emptyLabel="Write the chapter summary to complete it"
                [value]="info.chapterSummary"
                [saveFn]="saveChapterSummaryFn(info.chapter.id)"
              />
            </section>

            <section>
              <h3>How to distil</h3>
              <ol class="how">
                <li>
                  Select a passage that matters and
                  <span class="mk-b">bold</span> it (B).
                </li>
                <li>
                  Of the bold, <span class="mk-h">highlight</span> the best (H).
                </li>
                <li>
                  Write the chapter summary in your own words to complete the
                  chapter.
                </li>
              </ol>
            </section>
          </aside>
        </div>
      </div>
    }
  `,
  styleUrl: './focus-reader.component.css',
})
export class FocusReaderComponent {
  public readonly store = inject(GraphStore);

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
    return {
      chapter,
      page,
      pages: distill.pages,
      pageIndex,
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
      chapterSummary: cached?.chapterSummary ?? null,
      hasPrev: Boolean(this.store.adjacentPage(chapter.id, page.page, -1)),
      hasNext: Boolean(this.store.adjacentPage(chapter.id, page.page, 1)),
      obsidianNotePath: `${chapter.id.replace(/\.md$/, '')}#Page ${page.page}`,
    };
  });

  public pageFill(mark: string): string {
    return GRAPH_MARK_FILL[mark] ?? 'var(--untouched)';
  }

  public selectFocusPage(chapterId: string, page: number): void {
    this.store.openFocus(chapterId, page);
  }

  public saveChapterSummaryFn(
    chapterId: string,
  ): (text: string) => Promise<boolean> {
    return (text: string) => this.store.saveChapterSummary(chapterId, text);
  }
}
