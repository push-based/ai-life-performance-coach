import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
} from '@angular/core';
import type {
  ReadingShelfGroup,
  ReadingStatusDto,
} from '@askesis/vault-view-data-access';
import { statusColor } from '../../reading-helpers.js';
import { ReadingCardCompositeComponent } from '../reading-card/reading-card.component.js';

@Component({
  selector: 'vault-reading-shelf-list',
  imports: [ReadingCardCompositeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shelf-list.component.html',
  styleUrl: './shelf-list.component.css',
})
export class ReadingShelfListCompositeComponent {
  public readonly shelves = input.required<ReadingShelfGroup[]>();
  public readonly selectedPath = input<string | null>(null);

  public readonly selectItem = output<string>();

  private readonly toggled = signal<Partial<Record<ReadingStatusDto, boolean>>>(
    {},
  );

  public dotColor(status: ReadingStatusDto): string {
    return statusColor(status);
  }

  public isExpanded(group: ReadingShelfGroup): boolean {
    const manual = this.toggled()[group.status];
    if (manual !== undefined) return manual;
    return !group.collapsedByDefault;
  }

  public toggleShelf(group: ReadingShelfGroup): void {
    const next = !this.isExpanded(group);
    this.toggled.update((prev) => ({ ...prev, [group.status]: next }));
  }
}
