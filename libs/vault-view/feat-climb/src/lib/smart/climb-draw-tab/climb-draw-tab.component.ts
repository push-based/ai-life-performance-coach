import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  ClimbStore,
  type AssertionMarkValue,
  type GenerateResultDto,
  type RevealResultDto,
  type StructurePreviewDto,
} from '@ai-coach/vault-view-data-access';
import {
  ButtonAtomComponent,
  ResultPanelAtomComponent,
  SegmentedGroupMoleculeComponent,
  type SegmentedOption,
} from '@ai-coach/vault-view-ui';
import { ClimbBoardSmartComponent } from '../climb-board/climb-board.component.js';
import {
  ClimbRevealPanelCompositeComponent,
  type MarkRowState,
} from '../../composite/climb-reveal-panel/climb-reveal-panel.component.js';

@Component({
  selector: 'vault-climb-draw-tab-smart',
  imports: [
    ButtonAtomComponent,
    ResultPanelAtomComponent,
    SegmentedGroupMoleculeComponent,
    ClimbBoardSmartComponent,
    ClimbRevealPanelCompositeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './climb-draw-tab.component.html',
  styleUrl: './climb-draw-tab.component.css',
})
export class ClimbDrawTabSmartComponent {
  public readonly store = inject(ClimbStore);
  private readonly board = viewChild(ClimbBoardSmartComponent);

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

  public setMark(index: number, mark: AssertionMarkValue): void {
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
    boardCmp: ClimbBoardSmartComponent,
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
