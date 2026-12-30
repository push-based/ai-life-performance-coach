import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import {
  GraphStore,
  type ExpressionSourceSummary,
  type GraphNodeDto,
} from '@askesis/vault-view-data-access';
import {
  DetailDrawerMoleculeComponent,
  type MetricTileItem,
} from '@askesis/vault-view-ui';
import {
  distillMarkLabel,
  fillOfNode,
  GRAPH_MARK_FILL,
  GRAPH_STAGES,
  labelOf,
  pluralize,
} from '@askesis/vault-view-util';
import { GraphBookDetailCompositeComponent } from '../../composite/graph-book-detail/graph-book-detail.component.js';
import { GraphChapterDetailCompositeComponent } from '../../composite/graph-chapter-detail/graph-chapter-detail.component.js';
import { GraphExpressionDetailCompositeComponent } from '../../composite/graph-expression-detail/graph-expression-detail.component.js';
import { GraphNoteDetailCompositeComponent } from '../../composite/graph-note-detail/graph-note-detail.component.js';
import {
  GraphOverviewDetailCompositeComponent,
  type BookOverviewItem,
} from '../../composite/graph-overview-detail/graph-overview-detail.component.js';
import { GraphPageDetailCompositeComponent } from '../../composite/graph-page-detail/graph-page-detail.component.js';
import { GraphPresentationDetailCompositeComponent } from '../../composite/graph-presentation-detail/graph-presentation-detail.component.js';
import { GraphSlideDetailCompositeComponent } from '../../composite/graph-slide-detail/graph-slide-detail.component.js';

@Component({
  selector: 'vault-graph-detail-panel-smart',
  imports: [
    DetailDrawerMoleculeComponent,
    GraphBookDetailCompositeComponent,
    GraphChapterDetailCompositeComponent,
    GraphExpressionDetailCompositeComponent,
    GraphNoteDetailCompositeComponent,
    GraphOverviewDetailCompositeComponent,
    GraphPageDetailCompositeComponent,
    GraphPresentationDetailCompositeComponent,
    GraphSlideDetailCompositeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './graph-detail-panel.component.html',
  styleUrl: './graph-detail-panel.component.css',
})
export class GraphDetailPanelSmartComponent {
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
    () => [
      ...this.store.books().map((b) => {
        const c = this.store.bookCounts(b.id);
        const stage = labelOf(GRAPH_STAGES, b.stage);
        return {
          id: b.id,
          title: b.title,
          fill: fillOfNode(b),
          summary: `${stage} · ${c.complete}/${c.total} chapters · ${pluralize(b.notesFrom?.length ?? 0, 'note')} · ${pluralize(b.conceptsFrom?.length ?? 0, 'concept')}`,
        };
      }),
      ...this.store.courses().map((course) => {
        const c = this.store.courseCounts(course.id);
        return {
          id: course.id,
          title: course.title,
          fill: fillOfNode(course),
          summary: `Video course · ${c.complete}/${c.total} lessons · ${pluralize(course.conceptsFrom?.length ?? 0, 'concept')}`,
        };
      }),
    ],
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

  public bookConcepts(bookId: string): GraphNodeDto[] {
    return this.store.conceptsByBook().get(bookId) ?? [];
  }

  public bookReadingNotes(bookId: string): GraphNodeDto[] {
    return this.store.notesByBook().get(bookId) ?? [];
  }

  public courseConcepts(courseId: string): GraphNodeDto[] {
    return this.store.conceptsByCourse().get(courseId) ?? [];
  }

  public courseNotes(courseId: string): GraphNodeDto[] {
    return this.store.notesByCourse().get(courseId) ?? [];
  }

  public projectNotesOf(n: GraphNodeDto): GraphNodeDto[] {
    return n.project
      ? (this.store.projectNotesByProject().get(n.id) ?? [])
      : [];
  }

  public workstreamsOf(n: GraphNodeDto): GraphNodeDto[] {
    return n.project ? (this.store.workstreamsByProject().get(n.id) ?? []) : [];
  }

  public chapterConcepts(chapterId: string): GraphNodeDto[] {
    return this.store.conceptsForChapter(chapterId);
  }

  public bookConceptCountForChapter(n: GraphNodeDto): number {
    return n.book ? (this.store.conceptsByBook().get(n.book)?.length ?? 0) : 0;
  }

  public expressionSourcesOf(n: GraphNodeDto): ExpressionSourceSummary {
    return this.store.expressionSources(n.id);
  }

  public presentationSlidesOf(presId: string): GraphNodeDto[] {
    return this.store.slidesByPresentation().get(presId) ?? [];
  }

  public presentationExpanded(presId: string): boolean {
    return this.store.expandedPresentations().has(presId);
  }

  public parentPresentationOf(n: GraphNodeDto): GraphNodeDto | null {
    return n.presentation
      ? (this.store.byId().get(n.presentation) ?? null)
      : null;
  }

  public slideConceptsOf(slideId: string): GraphNodeDto[] {
    return this.store.conceptsForSlide(slideId);
  }

  public adjacentSlideId(n: GraphNodeDto, dir: -1 | 1): string | null {
    if (!n.presentation) return null;
    const list = this.store.slidesByPresentation().get(n.presentation) ?? [];
    const idx = list.findIndex((s) => s.id === n.id);
    if (idx < 0) return null;
    return list[idx + dir]?.id ?? null;
  }

  public selectAndExpand(nodeId: string): void {
    const target = this.store.byId().get(nodeId);
    if (target) this.store.expandContainerForNode(target);
    this.store.select(nodeId);
  }

  public expressionsFor(nodeId: string): GraphNodeDto[] {
    return this.store.expressionsFor(nodeId);
  }

  public sourceNodesOf(n: GraphNodeDto): GraphNodeDto[] {
    if (!n.concept) return [];
    const byId = this.store.byId();
    const seen = new Set<string>();
    const books: GraphNodeDto[] = [];
    const chapters: GraphNodeDto[] = [];
    const add = (node: GraphNodeDto | undefined) => {
      if (!node || seen.has(node.id)) return;
      seen.add(node.id);
      if (node.rawRole === 'index') books.push(node);
      else if (node.raw) chapters.push(node);
    };
    for (const m of this.store.selectedNeighbors()) {
      if (!m.raw) continue;
      if (m.book) add(byId.get(m.book));
      add(m);
    }
    for (const b of this.store.books()) {
      if (b.conceptsFrom?.includes(n.id)) add(b);
    }
    for (const ch of this.store.nodes()) {
      if (ch.rawRole === 'chapter' && ch.conceptsFrom?.includes(n.id)) {
        if (ch.book) add(byId.get(ch.book));
        add(ch);
      }
    }
    return [...books, ...chapters];
  }
}
