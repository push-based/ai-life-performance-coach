import { Component, computed, inject } from '@angular/core';
import {
  GraphStore,
  type GraphNodeDto,
} from '@ai-coach/vault-view-data-access';
import {
  ButtonComponent,
  DetailDrawerComponent,
  EyebrowComponent,
  MetricTilesComponent,
  NoteLinksComponent,
  PagerComponent,
  SectionCardComponent,
  StatusPillComponent,
  StepperComponent,
  type MetricTileItem,
  type StepperItem,
} from '@ai-coach/vault-view-ui';
import {
  bucketOfNode,
  chapterFillOf,
  distillMarkLabel,
  fillOfNode,
  GRAPH_BUCKETS,
  GRAPH_CHAPTER_STATE_LABEL,
  GRAPH_MARK_FILL,
  GRAPH_MASTERY,
  GRAPH_MASTERY_RING,
  GRAPH_PLAN_LEVELS,
  GRAPH_STAGES,
  GRAPH_WORKSTREAM_STATES,
  labelOf,
  pluralize,
  workstreamFillOf,
} from '@ai-coach/vault-view-util';
import { NoteReaderComponent } from '../note-reader/note-reader.component.js';
import { PassageEditorComponent } from '../passage-editor/passage-editor.component.js';
import { SummaryEditorComponent } from '../summary-editor/summary-editor.component.js';

@Component({
  selector: 'vault-graph-detail-panel',
  imports: [
    ButtonComponent,
    DetailDrawerComponent,
    EyebrowComponent,
    MetricTilesComponent,
    NoteLinksComponent,
    PagerComponent,
    SectionCardComponent,
    StatusPillComponent,
    StepperComponent,
    NoteReaderComponent,
    PassageEditorComponent,
    SummaryEditorComponent,
  ],
  template: `
    <vault-detail-drawer ariaLabel="Graph details">
      @if (selectedPageInfo(); as pi) {
        <vault-section-card>
          <vault-eyebrow
            [label]="'Page ' + pi.page.page"
            [color]="pi.markColor"
          />
          <h2>{{ pi.chapter.title }}</h2>
          <div class="pills">
            <vault-status-pill [label]="pi.markLabel" [color]="pi.markColor" />
            @if (pi.page.summary) {
              <vault-status-pill label="Page summary" color="var(--complete)" />
            }
          </div>
          <div class="actions">
            <vault-button
              variant="primary"
              title="Read and distil in the middle of the screen (E)"
              (clicked)="store.openFocus(pi.chapter.id, pi.page.page)"
            >
              Edit mode
            </vault-button>
            <vault-button (clicked)="store.clearSelectedPage()">
              ↑ Chapter
            </vault-button>
            <vault-note-links
              variant="button"
              [vaultName]="pi.vaultName"
              [notePath]="pi.obsidianNotePath"
              obsidianLabel="Obsidian"
            />
          </div>
        </vault-section-card>

        <vault-section-card>
          <vault-pager
            [label]="
              'Page ' +
              (pi.pageIndex + 1) +
              ' of ' +
              pi.totalPages +
              ' in this chapter'
            "
            [hasPrev]="pi.hasPrev"
            [hasNext]="pi.hasNext"
            (prev)="store.stepSelectedPage(-1)"
            (next)="store.stepSelectedPage(1)"
          />
        </vault-section-card>

        <vault-section-card>
          <vault-passage-editor
            [chapterId]="pi.chapter.id"
            [page]="pi.page.page"
          />
        </vault-section-card>

        <vault-section-card>
          <p class="hint-text">
            Select text to bold or highlight it. Changes are saved to the
            chapter note, so Obsidian shows them at once.
          </p>
        </vault-section-card>
      } @else if (store.selectedNode(); as n) {
        @if (n.rawRole === 'index') {
          <vault-section-card>
            <vault-eyebrow label="Book" [color]="fillOf(n)" />
            <h2>{{ n.title }}</h2>
            <div class="path">{{ n.id }}</div>
            <div class="actions">
              <vault-note-links
                variant="button"
                [vaultName]="vaultName()"
                [notePath]="obsidianNotePath(n.id)"
              />
            </div>
          </vault-section-card>

          <vault-section-card [heading]="'Stage · ' + stageLabel(n.stage)">
            <vault-stepper [steps]="bookSteps(n)" ariaLabel="Book stage" />
          </vault-section-card>

          @let counts = store.bookCounts(n.id);
          <vault-section-card heading="Chapters distilled">
            <vault-metric-tiles
              class="tiles-gap"
              [tiles]="bookTiles(counts.complete, counts.total)"
            />
            <div class="cells">
              @for (ch of counts.chapters; track ch.id; let i = $index) {
                <button
                  type="button"
                  class="cell"
                  [title]="ch.title"
                  [style.background]="chapterBg(ch)"
                  (click)="store.select(ch.id)"
                >
                  {{ i + 1 }}
                </button>
              }
            </div>
          </vault-section-card>
        } @else if (n.distill) {
          <vault-section-card>
            <vault-eyebrow label="Chapter" [color]="chapterBg(n)" />
            <h2>{{ n.title }}</h2>
            @if (bookOf(n); as parentBook) {
              <div class="parent-link">
                <vault-button size="sm" (clicked)="store.select(parentBook.id)">
                  ↑ {{ parentBook.title }}
                </vault-button>
              </div>
            }
            <div class="actions">
              @if (n.distill.pages.length) {
                <vault-button
                  variant="primary"
                  title="Read and distil in the middle of the screen (E)"
                  (clicked)="store.openFocus(n.id, n.distill.pages[0].page)"
                >
                  Edit mode
                </vault-button>
              }
              <vault-note-links
                variant="button"
                [vaultName]="vaultName()"
                [notePath]="obsidianNotePath(n.id)"
              />
            </div>
          </vault-section-card>

          <vault-section-card heading="Pages">
            <vault-status-pill
              vaultCardHeaderEnd
              [label]="chapterStateLabel(n.distill.state)"
              [color]="chapterBg(n)"
            />
            <div class="cells pages">
              @for (p of n.distill.pages; track p.page) {
                <button
                  type="button"
                  class="cell"
                  [class.empty]="p.empty"
                  [class.summ]="p.summary"
                  [style.background]="
                    p.empty ? 'transparent' : pageFill(p.mark)
                  "
                  (click)="store.selectPage(n.id, p.page)"
                >
                  {{ p.page }}
                </button>
              }
            </div>
          </vault-section-card>

          <vault-section-card>
            <vault-summary-editor
              title="Chapter summary"
              hint="The whole chapter in your own words. Writing it completes the chapter."
              emptyLabel="Write the chapter summary to complete it"
              [value]="chapterSummaryOf(n)"
              [saveFn]="saveChapterSummaryFn(n.id)"
            />
          </vault-section-card>
        } @else {
          <vault-section-card>
            <vault-eyebrow [label]="kindLabel(n)" [color]="fillOf(n)" />
            <h2>{{ n.title }}</h2>
            <div class="path">{{ n.id }}</div>
            <div class="actions">
              <vault-note-links
                variant="button"
                [vaultName]="vaultName()"
                [notePath]="obsidianNotePath(n.id)"
              />
            </div>
          </vault-section-card>

          <vault-section-card>
            <vault-note-reader [noteId]="n.id" />
          </vault-section-card>

          <vault-section-card>
            <dl class="rows">
              <dt>PARA</dt>
              <dd>{{ bucketLabel(n) }}</dd>
              @if (n.workstream && n.workstreamStatus) {
                <dt>Status</dt>
                <dd>
                  <vault-status-pill
                    [label]="workstreamStateLabel(n.workstreamStatus)"
                    [color]="workstreamColor(n.workstreamStatus)"
                  />
                </dd>
              }
              @if (!n.raw) {
                <dt>Mastery</dt>
                <dd>
                  <vault-status-pill
                    [label]="masteryLabel(n.mastery)"
                    [color]="masteryColor(n.mastery)"
                  />
                </dd>
                <dt>Next review</dt>
                <dd>{{ n.nextReview || '—' }}</dd>
              }
              <dt>Links</dt>
              <dd>{{ store.selectedNeighbors().length }}</dd>
            </dl>
          </vault-section-card>

          @if (store.selectedNeighbors().length) {
            <vault-section-card heading="Linked">
              <ul class="list">
                @for (m of store.selectedNeighbors().slice(0, 12); track m.id) {
                  <li>
                    <button type="button" (click)="store.select(m.id)">
                      <i
                        class="mark"
                        [class.dia]="m.concept"
                        [class.sq]="m.raw"
                        [class.hex]="m.plan"
                        [style.background]="fillOf(m)"
                      ></i>
                      <span class="grow">
                        <b>{{ m.title }}</b>
                        <small>{{ linkedSubtitle(m) }}</small>
                      </span>
                    </button>
                  </li>
                }
              </ul>
            </vault-section-card>
          }
        }
      } @else if (store.graph(); as g) {
        <vault-section-card>
          <vault-eyebrow label="Second brain" />
          <h2>{{ g.vaultName }}</h2>
          <p class="lede">
            Notes filed by PARA, books distilled page by page, and the concept
            notes that get sparred. Pick a note to read it.
          </p>
          <vault-metric-tiles [tiles]="overviewTiles()" />
        </vault-section-card>

        <vault-section-card heading="Where notes live">
          <div class="bar">
            @for (p of nonZeroBuckets(); track p.key) {
              <i
                [title]="p.name + ': ' + p.value"
                [style.width.%]="(p.value / totalNodes()) * 100"
                [style.background]="p.color"
              ></i>
            }
          </div>
          <div class="bar-legend">
            @for (p of nonZeroBuckets(); track p.key) {
              <span>
                <i class="mark" [style.background]="p.color"></i>
                <b>{{ p.value }}</b>
                {{ p.name }}
              </span>
            }
          </div>
        </vault-section-card>

        @if (store.books().length) {
          <vault-section-card heading="Reading">
            <ul class="list">
              @for (b of store.books(); track b.id) {
                @let c = store.bookCounts(b.id);
                <li>
                  <button type="button" (click)="store.select(b.id)">
                    <i
                      class="mark sq mark-lg"
                      [style.background]="fillOf(b)"
                    ></i>
                    <span class="grow">
                      <b>{{ b.title }}</b>
                      <small>{{
                        bookSummaryLine(b, c.complete, c.total)
                      }}</small>
                    </span>
                  </button>
                </li>
              }
            </ul>
          </vault-section-card>
        }

        <vault-section-card heading="Sparring">
          <div class="bar">
            @for (p of nonZeroMastery(); track p.key) {
              <i
                [title]="p.name + ': ' + p.value"
                [style.width.%]="(p.value / totalSparrable()) * 100"
                [style.background]="p.color"
              ></i>
            }
          </div>
          <div class="bar-legend">
            @for (p of store.masteryStats(); track p.key) {
              <span>
                <i class="mark" [style.background]="p.color"></i>
                <b>{{ p.value }}</b>
                {{ p.name }}
              </span>
            }
          </div>
        </vault-section-card>
      }
    </vault-detail-drawer>
  `,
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
  public readonly nonZeroBuckets = computed(() =>
    this.store.bucketStats().filter((b) => b.value > 0),
  );
  public readonly nonZeroMastery = computed(() =>
    this.store.masteryStats().filter((m) => m.value > 0),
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

  public bookTiles(complete: number, total: number): readonly MetricTileItem[] {
    return [
      {
        value: `${complete} / ${total}`,
        label:
          'chapters complete — a chapter is complete once its summary is written',
        wide: true,
      },
    ];
  }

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

  public fillOf(n: GraphNodeDto): string {
    return fillOfNode(n);
  }

  public chapterBg(n: GraphNodeDto): string {
    return chapterFillOf(n) ?? 'var(--untouched)';
  }

  public pageFill(mark: string): string {
    return GRAPH_MARK_FILL[mark] ?? 'var(--untouched)';
  }

  public bookOf(n: GraphNodeDto): GraphNodeDto | null {
    return n.book ? (this.store.byId().get(n.book) ?? null) : null;
  }

  public kindLabel(n: GraphNodeDto): string {
    if (n.concept) return 'Concept note';
    if (n.raw) return 'Raw resource';
    if (n.workstream) return 'Workstream';
    if (n.project) return 'Project';
    if (n.plan) {
      return n.planLevel
        ? `${labelOf(GRAPH_PLAN_LEVELS, n.planLevel)} plan`
        : 'Plan';
    }
    return 'Note';
  }

  public bucketLabel(n: GraphNodeDto): string {
    return labelOf(GRAPH_BUCKETS, bucketOfNode(n));
  }

  public workstreamStateLabel(status: string): string {
    return labelOf(GRAPH_WORKSTREAM_STATES, status);
  }

  public workstreamColor(status: GraphNodeDto['workstreamStatus']): string {
    return workstreamFillOf(status);
  }

  public masteryLabel(mastery: string): string {
    return labelOf(GRAPH_MASTERY, mastery);
  }

  public masteryColor(mastery: GraphNodeDto['mastery']): string {
    return GRAPH_MASTERY_RING[mastery] ?? 'var(--muted)';
  }

  public stageLabel(stage: string | null): string {
    return labelOf(GRAPH_STAGES, stage);
  }

  public chapterStateLabel(state: string): string {
    return GRAPH_CHAPTER_STATE_LABEL[state] ?? state;
  }

  public linkedSubtitle(m: GraphNodeDto): string {
    return m.planLevel
      ? `${labelOf(GRAPH_PLAN_LEVELS, m.planLevel)} plan`
      : this.bucketLabel(m);
  }

  public bookSteps(b: GraphNodeDto): StepperItem[] {
    const c = this.store.bookCounts(b.id);
    return [
      { name: 'Read', done: Boolean(b.readOn) },
      { name: 'Notes', done: (b.notesFrom?.length ?? 0) > 0 },
      { name: 'Distilling', done: c.complete + c.progress > 0 },
      { name: 'Distilled', done: c.total > 0 && c.complete === c.total },
      { name: 'Concepts', done: (b.conceptsFrom?.length ?? 0) > 0 },
    ];
  }

  public bookSummaryLine(
    b: GraphNodeDto,
    complete: number,
    total: number,
  ): string {
    return `${this.stageLabel(b.stage)} · ${complete}/${total} chapters · ${pluralize(b.notesFrom?.length ?? 0, 'note')} · ${pluralize(b.conceptsFrom?.length ?? 0, 'concept')}`;
  }

  public obsidianNotePath(id: string): string {
    return id.replace(/\.md$/, '');
  }
}
