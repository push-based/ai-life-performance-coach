import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import type {
  ReadingItemDto,
  ReadingOperationalPatchDto,
  ReadingSaveState,
  ReadingStatusDto,
} from '@askesis/vault-view-data-access';
import {
  ButtonAtomComponent,
  SectionCardAtomComponent,
} from '@askesis/vault-view-ui';

const STATUS_OPTIONS: readonly { value: ReadingStatusDto; label: string }[] = [
  { value: 'planned', label: 'Planned' },
  { value: 'reading', label: 'Reading' },
  { value: 'read', label: 'Read' },
  { value: 'paused', label: 'Paused' },
  { value: 'dropped', label: 'Dropped' },
];

const STAR_VALUES = [1, 2, 3, 4, 5] as const;

function parseOptionalInt(raw: string): number | null | 'invalid' {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^-?\d+$/.test(trimmed)) return 'invalid';
  return Number(trimmed);
}

@Component({
  selector: 'vault-reading-quick-edit',
  imports: [ButtonAtomComponent, SectionCardAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reading-quick-edit.component.html',
  styleUrl: './reading-quick-edit.component.css',
})
export class ReadingQuickEditCompositeComponent {
  public readonly item = input.required<ReadingItemDto>();
  public readonly saveState = input<ReadingSaveState>('idle');
  public readonly saveError = input<string | null>(null);

  public readonly patch = output<ReadingOperationalPatchDto>();
  public readonly reloadLatest = output<void>();
  public readonly dismissError = output<void>();

  public readonly statusOptions = STATUS_OPTIONS;
  public readonly stars = STAR_VALUES;

  public readonly currentPageDraft = signal<string>('');
  public readonly totalPagesDraft = signal<string>('');
  public readonly finishedYearDraft = signal<string>('');
  public readonly hoveredStar = signal<number | null>(null);
  private lastPatch: ReadingOperationalPatchDto | null = null;

  public readonly isSaving = computed(() => this.saveState() === 'saving');
  public readonly isConflict = computed(() => this.saveState() === 'conflict');
  public readonly isDisabled = computed(
    () => this.isSaving() || this.isConflict(),
  );

  public readonly parsedCurrentPage = computed(() =>
    parseOptionalInt(this.currentPageDraft()),
  );
  public readonly parsedTotalPages = computed(() =>
    parseOptionalInt(this.totalPagesDraft()),
  );
  public readonly parsedFinishedYear = computed(() =>
    parseOptionalInt(this.finishedYearDraft()),
  );

  public readonly validationError = computed<string | null>(() => {
    const cur = this.parsedCurrentPage();
    const tot = this.parsedTotalPages();
    const year = this.parsedFinishedYear();
    if (cur === 'invalid' || (cur !== null && cur < 0)) {
      return 'Current page must be 0 or greater.';
    }
    if (tot === 'invalid' || (tot !== null && tot < 1)) {
      return 'Total pages must be 1 or greater.';
    }
    if (cur !== null && tot !== null && cur > tot) {
      return 'Current page cannot exceed total pages.';
    }
    if (
      this.item().status === 'read' &&
      (year === 'invalid' || (year !== null && (year < 1900 || year > 2100)))
    ) {
      return 'Finished year must be between 1900 and 2100.';
    }
    return null;
  });

  public readonly isNumericDirty = computed(() => {
    const it = this.item();
    const cur = this.parsedCurrentPage();
    const tot = this.parsedTotalPages();
    const year = this.parsedFinishedYear();
    if (cur === 'invalid' || tot === 'invalid' || year === 'invalid') {
      return true;
    }
    if (cur !== it.currentPage || tot !== it.totalPages) return true;
    if (it.status === 'read' && year !== it.finishedYear) return true;
    return false;
  });

  public readonly liveProgressPercent = computed<number | null>(() => {
    const cur = this.parsedCurrentPage();
    const tot = this.parsedTotalPages();
    if (
      cur === 'invalid' ||
      tot === 'invalid' ||
      cur === null ||
      tot === null ||
      tot <= 0
    ) {
      return null;
    }
    return Math.min(100, Math.max(0, Math.round((cur / tot) * 100)));
  });

  public readonly displayRating = computed(
    () => this.hoveredStar() ?? this.item().rating ?? 0,
  );

  constructor() {
    effect(() => {
      const it = this.item();
      this.currentPageDraft.set(
        it.currentPage !== null ? String(it.currentPage) : '',
      );
      this.totalPagesDraft.set(
        it.totalPages !== null ? String(it.totalPages) : '',
      );
      this.finishedYearDraft.set(
        it.finishedYear !== null ? String(it.finishedYear) : '',
      );
    });
  }

  private emitPatch(nextPatch: ReadingOperationalPatchDto): void {
    this.lastPatch = nextPatch;
    this.patch.emit(nextPatch);
  }

  public retryLastPatch(): void {
    if (this.isDisabled()) return;
    if (this.lastPatch) {
      this.patch.emit(this.lastPatch);
    } else {
      this.reloadLatest.emit();
    }
  }

  public onStatusChange(ev: Event): void {
    const value = (ev.target as HTMLSelectElement).value as ReadingStatusDto;
    if (value === this.item().status) return;
    this.emitPatch({ status: value });
  }

  public onCurrentPageInput(ev: Event): void {
    this.currentPageDraft.set((ev.target as HTMLInputElement).value);
  }

  public onTotalPagesInput(ev: Event): void {
    this.totalPagesDraft.set((ev.target as HTMLInputElement).value);
  }

  public onFinishedYearInput(ev: Event): void {
    this.finishedYearDraft.set((ev.target as HTMLInputElement).value);
  }

  public saveNumericFields(): void {
    if (
      this.isDisabled() ||
      !this.isNumericDirty() ||
      this.validationError() !== null
    ) {
      return;
    }
    const it = this.item();
    const cur = this.parsedCurrentPage();
    const tot = this.parsedTotalPages();
    const year = this.parsedFinishedYear();
    if (cur === 'invalid' || tot === 'invalid' || year === 'invalid') return;

    const nextPatch: ReadingOperationalPatchDto = {};
    if (cur !== it.currentPage) nextPatch.currentPage = cur;
    if (tot !== it.totalPages) nextPatch.totalPages = tot;
    if (it.status === 'read' && year !== it.finishedYear) {
      nextPatch.finishedYear = year;
    }
    if (Object.keys(nextPatch).length > 0) {
      this.emitPatch(nextPatch);
    }
  }

  public onNumericKeydown(ev: KeyboardEvent): void {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      this.saveNumericFields();
    }
  }

  public setRating(star: number): void {
    if (this.isDisabled()) return;
    const nextRating = this.item().rating === star ? null : star;
    this.emitPatch({ rating: nextRating });
  }

  public clearRating(): void {
    if (this.isDisabled() || this.item().rating === null) return;
    this.emitPatch({ rating: null });
  }

  public onStarKeydown(ev: KeyboardEvent, star: number): void {
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      this.setRating(Math.min(5, star + 1));
    } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowDown') {
      ev.preventDefault();
      this.setRating(Math.max(1, star - 1));
    }
  }

  public toggleDistillCandidate(): void {
    if (this.isDisabled()) return;
    this.emitPatch({ distillCandidate: !this.item().distillCandidate });
  }
}
