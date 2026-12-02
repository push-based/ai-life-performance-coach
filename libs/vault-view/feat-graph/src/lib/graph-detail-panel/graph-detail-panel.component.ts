import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import {
  GraphStore,
  type GraphNodeDto,
} from '@ai-coach/vault-view-data-access';
import {
  DetailDrawerComponent,
  type MetricTileItem,
} from '@ai-coach/vault-view-ui';
import {
  distillMarkLabel,
  fillOfNode,
  GRAPH_MARK_FILL,
  GRAPH_STAGES,
  labelOf,
  pluralize,
} from '@ai-coach/vault-view-util';
import { GraphBookDetailComponent } from '../graph-book-detail/graph-book-detail.component.js';
import { GraphChapterDetailComponent } from '../graph-chapter-detail/graph-chapter-detail.component.js';
import { GraphNoteDetailComponent } from '../graph-note-detail/graph-note-detail.component.js';
import {
  GraphOverviewDetailComponent,
  type BookOverviewItem,
} from '../graph-overview-detail/graph-overview-detail.component.js';
import { GraphPageDetailComponent } from '../graph-page-detail/graph-page-detail.component.js';

@Component({
  selector: 'vault-graph-detail-panel',
  imports: [
    DetailDrawerComponent,
    GraphBookDetailComponent,
    GraphChapterDetailComponent,
    GraphNoteDetailComponent,
    GraphOverviewDetailComponent,
    GraphPageDetailComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './graph-detail-panel.component.html',
  styleUrl: './graph-detail-panel.component.css',
})
export class GraphDetailPanelComponent {
  public readonly store = inject(GraphStore);

  public readonly vaultName = computed(
    () => this.store.graph()?.vaultName ?? '',
  );
  public readonly totalNodes = computed(() =>
    Math.max(1, this.store.nodes().length),
  );
  public readonly totalSparrable = computed(() =>
    Math.max(1, this.store.sparrable().length),
  );

  public readonly overviewTiles = computed<readonly MetricTileItem[]>(() => {
    const g = this.store.graph();
    if (!g) return [];
    const bookCount = this.store.books().length;
    return [
      { value: g.nodes.length, label: 'notes' },
      { value: g.edges.length, label: 'links' },
      { value: bookCount, label: bookCount === 1 ? 'book' : 'books' },
      { value: this.store.concepts().length, label: 'concept notes' },
    ];
  });

  public readonly bookOverviewItems = computed<readonly BookOverviewItem[]>(
    () =>
      this.store.books().map((b) => {
        const c = this.store.bookCounts(b.id);
        const stage = labelOf(GRAPH_STAGES, b.stage);
        return {
          id: b.id,
          title: b.title,
          fill: fillOfNode(b),
          summary: `${stage} · ${c.complete}/${c.total} chapters · ${pluralize(b.notesFrom?.length ?? 0, 'note')} · ${pluralize(b.conceptsFrom?.length ?? 0, 'concept')}`,
        };
      }),
  );

  public readonly selectedPageInfo = computed(() => {
    const sel = this.store.selectedPage();
    if (!sel) return null;
    const chapter = this.store.byId().get(sel.chapterId);
    const pages = chapter?.distill?.pages ?? [];
    const page = pages.find((p) => p.page === sel.page);
    if (!chapter || !page) return null;
    const pageIndex = pages.findIndex((p) => p.page === page.page);
    return {
      chapter,
      page,
      pageIndex,
      totalPages: pages.length,
      vaultName: this.vaultName(),
      markLabel: distillMarkLabel(page.mark, page.empty),
      markColor: page.empty
        ? 'var(--muted)'
        : (GRAPH_MARK_FILL[page.mark] ?? 'var(--untouched)'),
      hasPrev: Boolean(this.store.adjacentPage(chapter.id, page.page, -1)),
      hasNext: Boolean(this.store.adjacentPage(chapter.id, page.page, 1)),
      obsidianNotePath: `${chapter.id.replace(/\.md$/, '')}#Page ${page.page}`,
    };
  });

  public chapterSummaryOf(n: GraphNodeDto): string | null {
    const firstPage = n.distill?.pages[0]?.page;
    if (firstPage === undefined) return null;
    const cached = this.store.cachedPage(n.id, firstPage);
    if (!cached) {
      void this.store.loadPage(n.id, firstPage);
      return null;
    }
    return cached.chapterSummary;
  }

  public saveChapterSummaryFn(
    chapterId: string,
  ): (text: string) => Promise<boolean> {
    return (text: string) => this.store.saveChapterSummary(chapterId, text);
  }

  public bookOf(n: GraphNodeDto): GraphNodeDto | null {
    return n.book ? (this.store.byId().get(n.book) ?? null) : null;
  }
}
