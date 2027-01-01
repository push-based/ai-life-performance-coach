import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type {
  ReadingItemDto,
  ReadingOperationalPatchDto,
  ReadingSaveState,
} from '@askesis/vault-view-data-access';
import {
  ButtonAtomComponent,
  DetailDrawerMoleculeComponent,
  EyebrowAtomComponent,
  NoteLinksMoleculeComponent,
  SectionCardAtomComponent,
  StatusPillAtomComponent,
  TagAtomComponent,
} from '@askesis/vault-view-ui';
import { graphNoteHref } from '@askesis/vault-view-util';
import {
  formatLabel,
  formatMinutes,
  itemYearLabel,
  statusColor,
  statusLabel,
  trackLabel,
} from '../../reading-helpers.js';
import { ReadingQuickEditCompositeComponent } from '../reading-quick-edit/reading-quick-edit.component.js';

const STAR_INDICES = [1, 2, 3, 4, 5] as const;

@Component({
  selector: 'vault-reading-inspector',
  imports: [
    ButtonAtomComponent,
    DetailDrawerMoleculeComponent,
    EyebrowAtomComponent,
    NoteLinksMoleculeComponent,
    ReadingQuickEditCompositeComponent,
    SectionCardAtomComponent,
    StatusPillAtomComponent,
    TagAtomComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reading-inspector.component.html',
  styleUrl: './reading-inspector.component.css',
})
export class ReadingInspectorCompositeComponent {
  public readonly item = input.required<ReadingItemDto>();
  public readonly vaultName = input.required<string>();
  public readonly saveState = input<ReadingSaveState>('idle');
  public readonly saveError = input<string | null>(null);

  public readonly closed = output<void>();
  public readonly patch = output<ReadingOperationalPatchDto>();
  public readonly reloadLatest = output<void>();
  public readonly dismissError = output<void>();

  public readonly stars = STAR_INDICES;

  public readonly eyebrowLabel = computed(
    () =>
      `${trackLabel(this.item().track)} · ${formatLabel(this.item().format)}`,
  );

  public readonly eyebrowColor = computed(() =>
    this.item().track === 'growth' ? 'var(--resources)' : 'var(--inbox)',
  );

  public readonly statusText = computed(() => statusLabel(this.item().status));
  public readonly statusHue = computed(() => statusColor(this.item().status));
  public readonly yearText = computed(() => itemYearLabel(this.item()));
  public readonly showItemGraphLink = computed(
    () => this.item().inGraph === true,
  );

  public readonly hasPageProgress = computed(() => {
    const it = this.item();
    return (
      it.currentPage !== null &&
      it.totalPages !== null &&
      it.totalPages > 0 &&
      it.progressPercent !== null
    );
  });

  public readonly readingTimeText = computed(() => {
    const mins = this.item().estimatedMinutes;
    return mins !== null ? formatMinutes(mins) : null;
  });

  public readonly showDistillSection = computed(() => {
    const it = this.item();
    return (
      it.track === 'growth' || it.distillCandidate || it.rawSource !== null
    );
  });

  public readonly hasGrowthLinks = computed(() => {
    const it = this.item();
    return (
      it.linkedSkills.length > 0 ||
      it.linkedAreas.length > 0 ||
      it.linkedGoals.length > 0
    );
  });

  public readonly hasLineage = computed(() => {
    const it = this.item();
    return it.concepts.length > 0 || it.expressions.length > 0;
  });

  public graphHref(path: string): string {
    return graphNoteHref(path);
  }

  public climbHref(path: string): string {
    return `/climb#note=${encodeURIComponent(path)}`;
  }
}
