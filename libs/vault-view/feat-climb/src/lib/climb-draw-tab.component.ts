import { Component, effect, inject, signal, viewChild } from '@angular/core';
import {
  ClimbStore,
  type AssertionMarkValue,
  type GenerateResultDto,
  type RevealResultDto,
  type StructurePreviewDto,
} from '@ai-coach/vault-view-data-access';
import { ClimbBoardComponent } from './climb-board.component.js';

interface MarkRowState {
  assertion: string;
  why: string;
  mark: AssertionMarkValue;
  correction: string;
}

@Component({
  selector: 'vault-climb-draw-tab',
  imports: [ClimbBoardComponent],
  template: `
    <div class="vault-draw-tab">
      <div>
        <div class="group-btns">
          <button
            type="button"
            class="btn"
            [attr.aria-pressed]="_store.mode() === 'memory'"
            title="Draw it without looking, then compare"
            (click)="_store.setMode('memory')"
          >
            From memory
          </button>
          <button
            type="button"
            class="btn"
            [attr.aria-pressed]="_store.mode() === 'structure'"
            title="Draw and save the book's structure note"
            (click)="_store.setMode('structure')"
          >
            Structure
          </button>
        </div>

        <form
          class="topic-form"
          title="A subject you read several books on, such as ADHD"
          (submit)="onAddTopic($event, topicInput)"
        >
          <input #topicInput type="text" placeholder="New topic, e.g. ADHD" />
          <button class="btn" type="submit">Start</button>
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
          <button type="button" class="btn" (click)="addGroup()">
            + Group
          </button>
          <button type="button" class="btn" (click)="resetBoard()">
            Start over
          </button>
          <span class="spacer"></span>
          @if (_store.mode() === 'memory') {
            <button
              type="button"
              class="btn"
              title="Record that you could not draw it"
              (click)="onGo(true)"
            >
              I don't know
            </button>
          }
          <button type="button" class="btn primary" (click)="onGo(false)">
            {{ _store.mode() === 'memory' ? 'Reveal' : 'Preview save' }}
          </button>
        </div>

        <div class="board">
          <vault-climb-board />
        </div>

        @if (message(); as msg) {
          <div class="result">
            <p [class.err]="msg.isError">{{ msg.text }}</p>
          </div>
        }

        @if (structurePreview(); as preview) {
          <div class="result">
            @if (preview.errors?.length) {
              <b>Refused</b>
              <ul>
                @for (err of preview.errors; track err) {
                  <li class="err">{{ err }}</li>
                }
              </ul>
            } @else {
              <b>Preview: {{ preview.path }}</b>
              @if (preview.climbs?.length) {
                <ul>
                  @for (c of preview.climbs; track c.path) {
                    <li>{{ c.path }}: climb.group {{ c.climb.group }}</li>
                  }
                </ul>
              }
              @if (preview.warnings?.length) {
                <ul>
                  @for (w of preview.warnings; track w) {
                    <li class="muted">{{ w }}</li>
                  }
                </ul>
              }
              <button
                type="button"
                class="btn primary"
                (click)="confirmStructure(preview)"
              >
                Write it
              </button>
            }
          </div>
        }

        @if (revealResult(); as rev) {
          <div class="result">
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

                <button
                  type="button"
                  class="btn primary"
                  (click)="previewGenerate(rev.id)"
                >
                  Preview record
                </button>

                @if (generatePreview(); as gen) {
                  <div class="gen-status">
                    @if (gen.errors?.length) {
                      <ul>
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
                        <ul>
                          @for (w of gen.warnings; track w) {
                            <li class="muted">{{ w }}</li>
                          }
                        </ul>
                      }
                      <button
                        type="button"
                        class="btn primary"
                        (click)="confirmGenerate(rev.id)"
                      >
                        Record it
                      </button>
                    }
                  </div>
                }
              </div>
            </div>
          </div>
        }
      </div>
    </div>
  `,
  styleUrl: './climb-draw-tab.component.css',
})
export class ClimbDrawTabComponent {
  public readonly _store = inject(ClimbStore);
  private readonly board = viewChild(ClimbBoardComponent);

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
      const b = this._store.bookData();
      const mode = this._store.mode();
      const boardCmp = this.board();
      this.resetTick();
      if (!boardCmp) return;
      void this.loadBoard(boardCmp, b, mode);
    });
  }

  public addGroup(): void {
    this.board()?.addGroup();
  }

  public resetBoard(): void {
    this.resetTick.update((n) => n + 1);
  }

  public onAddTopic(ev: Event, inputEl: HTMLInputElement): void {
    ev.preventDefault();
    this._store.addTopic(inputEl.value);
    inputEl.value = '';
  }

  public async onGo(idk: boolean): Promise<void> {
    this.clearResults();
    const drawing = this.board()?.drawing() ?? { groups: [], builds_on: [] };
    if (this._store.mode() === 'structure') {
      const preview = await this._store.postStructure(drawing);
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
    const res = await this._store.postReveal(drawing, idk);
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
    const res = await this._store.postStructure(
      drawing,
      true,
      preview.versions,
    );
    if (res.executed) {
      this.structurePreview.set(null);
      this.message.set({
        text: `Written: ${preview.path}`,
        isError: false,
      });
      await this._store.load();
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
    const res = await this._store.postGenerate(id, this.buildMarkInputs());
    this.generatePreview.set(res);
  }

  public async confirmGenerate(id: string): Promise<void> {
    const res = await this._store.postGenerate(
      id,
      this.buildMarkInputs(),
      true,
    );
    this.generatePreview.set(res);
    if (res.executed) await this._store.load();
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
      prefill = await this._store.fetchStructure(bookData.book);
    }
    const concepts = bookData
      ? mode === 'structure'
        ? (bookData.candidates ?? bookData.concepts)
        : bookData.concepts
      : [];
    boardCmp.load({ concepts, prefill });
  }
}
