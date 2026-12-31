import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type { ReadingItemDto } from '@askesis/vault-view-data-access';
import {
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

const MAX_VISIBLE_CATEGORIES = 3;

@Component({
  selector: 'vault-reading-card',
  imports: [StatusPillAtomComponent, TagAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reading-card.component.html',
  styleUrl: './reading-card.component.css',
})
export class ReadingCardCompositeComponent {
  public readonly item = input.required<ReadingItemDto>();
  public readonly selected = input<boolean>(false);

  public readonly selectedChange = output<string>();

  public readonly statusText = computed(() => statusLabel(this.item().status));
  public readonly statusHue = computed(() => statusColor(this.item().status));
  public readonly formatText = computed(() => formatLabel(this.item().format));
  public readonly trackText = computed(() => trackLabel(this.item().track));
  public readonly yearText = computed(() => itemYearLabel(this.item()));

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

  public readonly progressFillColor = computed(() => {
    const it = this.item();
    if (it.status === 'read' || it.progressPercent === 100)
      return 'var(--done)';
    if (it.status === 'paused') return 'var(--slip)';
    return 'var(--accent)';
  });

  public readonly visibleCategories = computed(() =>
    this.item().categories.slice(0, MAX_VISIBLE_CATEGORIES),
  );

  public readonly overflowCategories = computed(() =>
    Math.max(0, this.item().categories.length - MAX_VISIBLE_CATEGORIES),
  );

  public readonly graphTargetHref = computed(() => {
    const it = this.item();
    if (it.inGraph) return graphNoteHref(it.path);
    if (it.rawSource) return graphNoteHref(it.rawSource.path);
    if (it.linkedSkills.length > 0)
      return graphNoteHref(it.linkedSkills[0].path);
    return null;
  });

  public readonly showFooter = computed(() => {
    const it = this.item();
    return (
      it.rawSource !== null ||
      it.concepts.length > 0 ||
      it.expressions.length > 0 ||
      this.graphTargetHref() !== null
    );
  });
}
