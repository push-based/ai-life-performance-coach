import { Component, effect, inject, signal, viewChild } from '@angular/core';
import {
  ClimbStore,
  type AssertionMarkValue,
  type GenerateResultDto,
  type RevealResultDto,
  type StructurePreviewDto,
} from '@ai-coach/vault-view-data-access';
import {
  ButtonComponent,
  ResultPanelComponent,
  SegmentedGroupComponent,
  type SegmentedOption,
} from '@ai-coach/vault-view-ui';
import { ClimbBoardComponent } from '../climb-board/climb-board.component.js';

interface MarkRowState {
  assertion: string;
  why: string;
  mark: AssertionMarkValue;
  correction: string;
}

@Component({
  selector: 'vault-climb-draw-tab',
  imports: [
    ButtonComponent,
    ResultPanelComponent,
    SegmentedGroupComponent,
    ClimbBoardComponent,
  ],
  template: `
    <div class="vault-draw-tab">
      <div>
        <vault-segmented-group
          [options]="modeOptions"
          [value]="store.mode()"
          ariaLabel="Draw mode"
          (valueChange)="onModeChange($event)"
        />

        <form
          class="topic-form"
          title="A subject you read several books on, such as ADHD"
          (submit)="onAddTopic($event, topicInput)"
        >
          <input #topicInput type="text" placeholder="New topic, e.g. ADHD" />
          <vault-button type="submit">Start</vault-button>
        </form>

        <p class="hint">
          A topic gathers concepts from any book into one structure. The
          concepts wait on the left. Add a group, name it, and drag concepts
          into it. Drag from a group's bottom handle to another group's top
          handle: the first builds on the second. Select an arrow or a group and
          press Delete to remove it.
        </p>
      </div>

      <div>
        <div class="bar">
          <vault-button (clicked)="addGroup()">+ Group</vault-button>
          <vault-button (clicked)="resetBoard()">Start over</vault-button>
          <span class="spacer"></span>
          @if (store.mode() === 'memory') {
            <vault-button
              title="Record that you could not draw it"
              (clicked)="onGo(true)"
            >
              I don't know
            </vault-button>
          }
          <vault-button variant="primary" (clicked)="onGo(false)">
            {{ store.mode() === 'memory' ? 'Reveal' : 'Preview save' }}
          </vault-button>
        </div>

        <div class="board">
          <vault-climb-board />
        </div>

        @if (message(); as msg) {
          <vault-result-panel
            [tone]="msg.isError ? 'error' : 'default'"
            [role]="msg.isError ? 'alert' : 'status'"
          >
            <p [class.err]="msg.isError">{{ msg.text }}</p>
          </vault-result-panel>
        }

        @if (structurePreview(); as preview) {
          <vault-result-panel
            [tone]="preview.errors?.length ? 'error' : 'default'"
          >
            @if (preview.errors?.length) {
              <b>Refused</b>
              <ul class="result-list">
                @for (err of preview.errors; track err) {
                  <li class="err">{{ err }}</li>
                }
              </ul>
            } @else {
              <b>Preview: {{ preview.path }}</b>
              @if (preview.climbs?.length) {
                <ul class="result-list">
                  @for (c of preview.climbs; track c.path) {
                    <li>{{ c.path }}: climb.group {{ c.climb.group }}</li>
                  }
                </ul>
              }
              @if (preview.warnings?.length) {
                <ul class="result-list">
                  @for (w of preview.warnings; track w) {
                    <li class="muted">{{ w }}</li>
                  }
                </ul>
              }
              <vault-button
                variant="primary"
                (clicked)="confirmStructure(preview)"
              >
                Write it
              </vault-button>
            }
          </vault-result-panel>
        }

        @if (revealResult(); as rev) {
          <vault-result-panel role="region">
            <p class="muted">
              Your drawing was saved at {{ rev.attempted_at }}, before the
              reveal at {{ rev.revealed_at }}.
            </p>
            <div class="compare">
              <div class="real">
                <h2>The structure note</h2>
                @for (g of reversedGroups(rev); track g.name) {
                  <div class="layer-box">
                    <b>{{ g.name }}</b>
                    <span class="muted">{{ conceptTitles(g.concepts) }}</span>
                  </div>
                }
                @if (rev.structure.buildsOn.length) {
                  <p class="muted">{{ buildsOnText(rev) }}</p>
                }
              </div>

              <div>
                <h2>Check each one</h2>
                <ul class="marks">
                  @for (
                    row of markRows();
                    track row.assertion;
                    let idx = $index
                  ) {
                    <li>
                      <b>{{ row.assertion }}</b>
                      <select
                        [value]="row.mark"
                        (change)="setMark(idx, $any($event.target).value)"
                      >
                        <option value="got it">got it</option>
                        <option value="wrong">wrong</option>
                        <option value="missed">missed</option>
                      </select>
                      <span class="why">suggested: {{ row.why }}</span>
                      @if (row.mark === 'wrong') {
                        <input
                          type="text"
                          placeholder="Your correction, in your own words"
                          [value]="row.correction"
                          (input)="
                            setCorrection(idx, $any($event.target).value)
                          "
                        />
                      }
                    </li>
                  }
                </ul>

                <vault-button
                  variant="primary"
                  (clicked)="previewGenerate(rev.id)"
                >
                  Preview record
                </vault-button>

                @if (generatePreview(); as gen) {
                  <div class="gen-status">
                    @if (gen.errors?.length) {
                      <ul class="result-list">
                        @for (err of gen.errors; track err) {
                          <li class="err">{{ err }}</li>
                        }
                      </ul>
                    } @else if (gen.executed) {
                      <p>
                        Recorded as a Generate attempt: {{ gen.session_id }}
                      </p>
                    } @else {
                      <p>
                        Will write {{ gen.sessionFile }} and set climb.generate
                        on {{ gen.climbs?.length ?? 0 }} concept notes.
                      </p>
                      @if (gen.warnings?.length) {
                        <ul class="result-list">
                          @for (w of gen.warnings; track w) {
                            <li class="muted">{{ w }}</li>
                          }
                        </ul>
                      }
                      <vault-button
                        variant="primary"
                        (clicked)="confirmGenerate(rev.id)"
                      >
                        Record it
                      </vault-button>
                    }
                  </div>
                }
              </div>
            </div>
          </vault-result-panel>
        }
      </div>
    </div>
  `,
  styleUrl: './climb-draw-tab.component.css',
})
export class ClimbDrawTabComponent {
  public readonly store = inject(ClimbStore);
  private readonly board = viewChild(ClimbBoardComponent);

  public readonly modeOptions: readonly SegmentedOption<
    'memory' | 'structure'
  >[] = [
    {
      value: 'memory',
      label: 'From memory',
      title: 'Draw it without looking, then compare',
    },
    {
      value: 'structure',
      label: 'Structure',
      title: "Draw and save the book's structure note",
    },
  ];

  public readonly message = signal<{ text: string; isError: boolean } | null>(
    null,
  );
  public readonly structurePreview = signal<StructurePreviewDto | null>(null);
  public readonly revealResult = signal<RevealResultDto | null>(null);
  public readonly markRows = signal<MarkRowState[]>([]);
  public readonly generatePreview = signal<GenerateResultDto | null>(null);
  private readonly resetTick = signal(0);

  constructor() {
    effect(() => {
      const b = this.store.bookData();
      const mode = this.store.mode();
      const boardCmp = this.board();
      this.resetTick();
      if (!boardCmp) return;
      void this.loadBoard(boardCmp, b, mode);
    });
  }

  public onModeChange(mode: string): void {
    this.store.setMode(mode as 'memory' | 'structure');
  }

  public addGroup(): void {
    this.board()?.addGroup();
  }

  public resetBoard(): void {
    this.resetTick.update((n) => n + 1);
  }

  public onAddTopic(ev: Event, inputEl: HTMLInputElement): void {
    ev.preventDefault();
    this.store.addTopic(inputEl.value);
    inputEl.value = '';
  }

  public async onGo(idk: boolean): Promise<void> {
    this.clearResults();
    const drawing = this.board()?.drawing() ?? { groups: [], builds_on: [] };
    if (this.store.mode() === 'structure') {
      const preview = await this.store.postStructure(drawing);
      this.structurePreview.set(preview);
      return;
    }
    if (!drawing.groups.length && !idk) {
      this.message.set({
        text: "Draw the groups first, or press I don't know.",
        isError: false,
      });
      return;
    }
    const res = await this.store.postReveal(drawing, idk);
    if (!res.ok) {
      this.message.set({
        text: res.data.error || 'could not reveal',
        isError: true,
      });
      return;
    }
    this.revealResult.set(res.data);
    this.markRows.set(
      res.data.marks.map((m) => ({
        assertion: m.assertion,
        why: m.why,
        mark: m.mark,
        correction: '',
      })),
    );
  }

  public async confirmStructure(preview: StructurePreviewDto): Promise<void> {
    const drawing = this.board()?.drawing() ?? { groups: [], builds_on: [] };
    const res = await this.store.postStructure(drawing, true, preview.versions);
    if (res.executed) {
      this.structurePreview.set(null);
      this.message.set({
        text: `Written: ${preview.path}`,
        isError: false,
      });
      await this.store.load();
    } else {
      this.structurePreview.set(res);
    }
  }

  public setMark(index: number, value: string): void {
    const mark = value as AssertionMarkValue;
    this.markRows.update((rows) =>
      rows.map((r, i) => (i === index ? { ...r, mark } : r)),
    );
  }

  public setCorrection(index: number, correction: string): void {
    this.markRows.update((rows) =>
      rows.map((r, i) => (i === index ? { ...r, correction } : r)),
    );
  }

  public async previewGenerate(id: string): Promise<void> {
    const res = await this.store.postGenerate(id, this.buildMarkInputs());
    this.generatePreview.set(res);
  }

  public async confirmGenerate(id: string): Promise<void> {
    const res = await this.store.postGenerate(id, this.buildMarkInputs(), true);
    this.generatePreview.set(res);
    if (res.executed) await this.store.load();
  }

  public reversedGroups(rev: RevealResultDto) {
    return rev.structure.groups.slice().reverse();
  }

  public conceptTitles(concepts: { title: string }[]): string {
    return concepts.map((c) => c.title).join(', ');
  }

  public buildsOnText(rev: RevealResultDto): string {
    return rev.structure.buildsOn.map((e) => `${e.from} → ${e.to}`).join(' · ');
  }

  private buildMarkInputs() {
    return this.markRows().map((r) => ({
      assertion: r.assertion,
      mark: r.mark,
      ...(r.correction.trim() ? { correction: r.correction.trim() } : {}),
    }));
  }

  private clearResults(): void {
    this.message.set(null);
    this.structurePreview.set(null);
    this.revealResult.set(null);
    this.generatePreview.set(null);
  }

  private async loadBoard(
    boardCmp: ClimbBoardComponent,
    bookData: ReturnType<ClimbStore['bookData']>,
    mode: ReturnType<ClimbStore['mode']>,
  ): Promise<void> {
    this.clearResults();
    let prefill = null;
    if (mode === 'structure' && bookData?.structure) {
      prefill = await this.store.fetchStructure(bookData.book);
    }
    const concepts = bookData
      ? mode === 'structure'
        ? (bookData.candidates ?? bookData.concepts)
        : bookData.concepts
      : [];
    boardCmp.load({ concepts, prefill });
  }
}
