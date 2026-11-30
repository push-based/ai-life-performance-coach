import { Component, computed, inject } from '@angular/core';
import {
  GraphStore,
  type GraphNodeDto,
} from '@ai-coach/vault-view-data-access';
import { StatusPillComponent } from '@ai-coach/vault-view-ui';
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
  obsidianUri,
  pluralize,
  workstreamFillOf,
} from '@ai-coach/vault-view-util';
import { NoteReaderComponent } from './note-reader.component.js';
import { PassageEditorComponent } from './passage-editor.component.js';
import { SummaryEditorComponent } from './summary-editor.component.js';

@Component({
  selector: 'vault-graph-detail-panel',
  imports: [
    StatusPillComponent,
    NoteReaderComponent,
    PassageEditorComponent,
    SummaryEditorComponent,
  ],
  template: `
    <aside class="glass vault-detail" aria-live="polite">
      @if (selectedPageInfo(); as pi) {
        <section class="card">
          <span class="eyebrow">
            <i [style.background]="pi.markColor"></i>
            Page {{ pi.page.page }}
          </span>
          <h2>{{ pi.chapter.title }}</h2>
          <div class="pills">
            <vault-status-pill [label]="pi.markLabel" [color]="pi.markColor" />
            @if (pi.page.summary) {
              <vault-status-pill label="Page summary" color="var(--complete)" />
            }
          </div>
          <div class="actions">
            <button
              type="button"
              class="btn primary"
              title="Read and distil in the middle of the screen (E)"
              (click)="_store.openFocus(pi.chapter.id, pi.page.page)"
            >
              Edit mode
            </button>
            <button
              type="button"
              class="btn"
              (click)="_store.clearSelectedPage()"
            >
              ↑ Chapter
            </button>
            <a class="btn" [href]="pi.obsidianHref">Obsidian</a>
          </div>
        </section>

        <section class="card">
          <div class="pager">
            <button
              type="button"
              class="btn"
              [disabled]="!pi.hasPrev"
              title="Previous page (←)"
              (click)="_store.stepSelectedPage(-1)"
            >
              ← Prev
            </button>
            <span class="muted">
              Page {{ pi.pageIndex + 1 }} of {{ pi.totalPages }} in this chapter
            </span>
            <button
              type="button"
              class="btn"
              [disabled]="!pi.hasNext"
              title="Next page (→)"
              (click)="_store.stepSelectedPage(1)"
            >
              Next →
            </button>
          </div>
        </section>

        <section class="card">
          <vault-passage-editor
            [chapterId]="pi.chapter.id"
            [page]="pi.page.page"
          />
        </section>

        <section class="card">
          <p class="hint-text">
            Select text to bold or highlight it. Changes are saved to the
            chapter note, so Obsidian shows them at once.
          </p>
        </section>
      } @else if (_store.selectedNode(); as n) {
        @if (n.rawRole === 'index') {
          <section class="card">
            <span class="eyebrow">
              <i [style.background]="fillOf(n)"></i>
              Book
            </span>
            <h2>{{ n.title }}</h2>
            <div class="path">{{ n.id }}</div>
            <div class="actions">
              <a class="btn" [href]="obsidianHref(n.id)">Open in Obsidian</a>
            </div>
          </section>

          <section class="card">
            <h3>Stage · {{ stageLabel(n.stage) }}</h3>
            <div class="stepper">
              @for (step of bookSteps(n); track step.name; let i = $index) {
                <div class="step" [class.done]="step.done">
                  <i>{{ step.done ? '✓' : i + 1 }}</i>
                  <span>{{ step.name }}</span>
                </div>
              }
            </div>
          </section>

          @let counts = _store.bookCounts(n.id);
          <section class="card">
            <h3>Chapters distilled</h3>
            <div class="tiles">
              <div class="tile wide">
                <b>{{ counts.complete }} / {{ counts.total }}</b>
                <span>
                  chapters complete — a chapter is complete once its summary is
                  written
                </span>
              </div>
            </div>
            <div class="cells">
              @for (ch of counts.chapters; track ch.id; let i = $index) {
                <button
                  type="button"
                  class="cell"
                  [title]="ch.title"
                  [style.background]="chapterBg(ch)"
                  (click)="_store.select(ch.id)"
                >
                  {{ i + 1 }}
                </button>
              }
            </div>
          </section>
        } @else if (n.distill) {
          <section class="card">
            <span class="eyebrow">
              <i [style.background]="chapterBg(n)"></i>
              Chapter
            </span>
            <h2>{{ n.title }}</h2>
            @if (bookOf(n); as parentBook) {
              <button
                type="button"
                class="btn small"
                (click)="_store.select(parentBook.id)"
              >
                ↑ {{ parentBook.title }}
              </button>
            }
            <div class="actions">
              @if (n.distill.pages.length) {
                <button
                  type="button"
                  class="btn primary"
                  title="Read and distil in the middle of the screen (E)"
                  (click)="_store.openFocus(n.id, n.distill.pages[0].page)"
                >
                  Edit mode
                </button>
              }
              <a class="btn" [href]="obsidianHref(n.id)">Open in Obsidian</a>
            </div>
          </section>

          <section class="card">
            <div class="row-head">
              <h3>Pages</h3>
              <vault-status-pill
                [label]="chapterStateLabel(n.distill.state)"
                [color]="chapterBg(n)"
              />
            </div>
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
                  (click)="_store.selectPage(n.id, p.page)"
                >
                  {{ p.page }}
                </button>
              }
            </div>
          </section>

          <section class="card">
            <vault-summary-editor
              title="Chapter summary"
              hint="The whole chapter in your own words. Writing it completes the chapter."
              emptyLabel="Write the chapter summary to complete it"
              [value]="chapterSummaryOf(n)"
              [saveFn]="saveChapterSummaryFn(n.id)"
            />
          </section>
        } @else {
          <section class="card">
            <span class="eyebrow">
              <i [style.background]="fillOf(n)"></i>
              {{ kindLabel(n) }}
            </span>
            <h2>{{ n.title }}</h2>
            <div class="path">{{ n.id }}</div>
            <div class="actions">
              <a class="btn" [href]="obsidianHref(n.id)">Open in Obsidian</a>
            </div>
          </section>

          <section class="card">
            <vault-note-reader [noteId]="n.id" />
          </section>

          <section class="card">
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
              <dd>{{ _store.selectedNeighbors().length }}</dd>
            </dl>
          </section>

          @if (_store.selectedNeighbors().length) {
            <section class="card">
              <h3>Linked</h3>
              <ul class="list">
                @for (
                  m of _store.selectedNeighbors().slice(0, 12);
                  track m.id
                ) {
                  <li>
                    <button type="button" (click)="_store.select(m.id)">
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
            </section>
          }
        }
      } @else if (_store.graph(); as g) {
        <section class="card">
          <span class="eyebrow">
            <i class="dot-accent"></i>
            Second brain
          </span>
          <h2>{{ g.vaultName }}</h2>
          <p class="lede">
            Notes filed by PARA, books distilled page by page, and the concept
            notes that get sparred. Pick a note to read it.
          </p>
          <div class="tiles">
            <div class="tile">
              <b>{{ g.nodes.length }}</b>
              <span>notes</span>
            </div>
            <div class="tile">
              <b>{{ g.edges.length }}</b>
              <span>links</span>
            </div>
            <div class="tile">
              <b>{{ _store.books().length }}</b>
              <span>{{ _store.books().length === 1 ? 'book' : 'books' }}</span>
            </div>
            <div class="tile">
              <b>{{ _store.concepts().length }}</b>
              <span>concept notes</span>
            </div>
          </div>
        </section>

        <section class="card">
          <h3>Where notes live</h3>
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
        </section>

        @if (_store.books().length) {
          <section class="card">
            <h3>Reading</h3>
            <ul class="list">
              @for (b of _store.books(); track b.id) {
                @let c = _store.bookCounts(b.id);
                <li>
                  <button type="button" (click)="_store.select(b.id)">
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
          </section>
        }

        <section class="card">
          <h3>Sparring</h3>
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
            @for (p of _store.masteryStats(); track p.key) {
              <span>
                <i class="mark" [style.background]="p.color"></i>
                <b>{{ p.value }}</b>
                {{ p.name }}
              </span>
            }
          </div>
        </section>
      }
    </aside>
  `,
  styleUrl: './graph-detail-panel.component.css',
})
export class GraphDetailPanelComponent {
  public readonly _store = inject(GraphStore);

  public readonly totalNodes = computed(() =>
    Math.max(1, this._store.nodes().length),
  );
  public readonly totalSparrable = computed(() =>
    Math.max(1, this._store.sparrable().length),
  );
  public readonly nonZeroBuckets = computed(() =>
    this._store.bucketStats().filter((b) => b.value > 0),
  );
  public readonly nonZeroMastery = computed(() =>
    this._store.masteryStats().filter((m) => m.value > 0),
  );

  public readonly selectedPageInfo = computed(() => {
    const sel = this._store.selectedPage();
    if (!sel) return null;
    const chapter = this._store.byId().get(sel.chapterId);
    const pages = chapter?.distill?.pages ?? [];
    const page = pages.find((p) => p.page === sel.page);
    if (!chapter || !page) return null;
    const pageIndex = pages.findIndex((p) => p.page === page.page);
    const vaultName = this._store.graph()?.vaultName ?? '';
    return {
      chapter,
      page,
      pageIndex,
      totalPages: pages.length,
      markLabel: distillMarkLabel(page.mark, page.empty),
      markColor: page.empty
        ? 'var(--muted)'
        : (GRAPH_MARK_FILL[page.mark] ?? 'var(--untouched)'),
      hasPrev: Boolean(this._store.adjacentPage(chapter.id, page.page, -1)),
      hasNext: Boolean(this._store.adjacentPage(chapter.id, page.page, 1)),
      obsidianHref: obsidianUri(
        vaultName,
        `${chapter.id.replace(/\.md$/, '')}#Page ${page.page}`,
      ),
    };
  });

  public chapterSummaryOf(n: GraphNodeDto): string | null {
    const firstPage = n.distill?.pages[0]?.page;
    if (firstPage === undefined) return null;
    const cached = this._store.cachedPage(n.id, firstPage);
    if (!cached) {
      void this._store.loadPage(n.id, firstPage);
      return null;
    }
    return cached.chapterSummary;
  }

  public saveChapterSummaryFn(
    chapterId: string,
  ): (text: string) => Promise<boolean> {
    return (text: string) => this._store.saveChapterSummary(chapterId, text);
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
    return n.book ? (this._store.byId().get(n.book) ?? null) : null;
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

  public bookSteps(b: GraphNodeDto): { name: string; done: boolean }[] {
    const c = this._store.bookCounts(b.id);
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

  public obsidianHref(id: string): string {
    const vaultName = this._store.graph()?.vaultName ?? '';
    return obsidianUri(vaultName, id.replace(/\.md$/, ''));
  }
}
