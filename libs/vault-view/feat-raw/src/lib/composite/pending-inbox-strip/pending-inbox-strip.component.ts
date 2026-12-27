import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import type { PendingInboxImageDto } from '@ai-coach/vault-view-data-access';
import { EyebrowAtomComponent } from '@ai-coach/vault-view-ui';

@Component({
  selector: 'vault-pending-inbox-strip',
  imports: [EyebrowAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pending-inbox-strip.component.html',
  styleUrl: './pending-inbox-strip.component.css',
})
export class PendingInboxStripCompositeComponent {
  public readonly items = input.required<readonly PendingInboxImageDto[]>();
  public readonly selectedPath = input<string | null>(null);
  public readonly layout = input<'strip' | 'grid'>('strip');
  public readonly imageSrc = input.required<(path: string) => string>();

  public readonly selected = output<string>();

  public readonly brokenPaths = signal<ReadonlySet<string>>(new Set());

  constructor() {
    effect(() => {
      this.items();
      this.brokenPaths.set(new Set());
    });
  }

  public onImageError(path: string): void {
    this.brokenPaths.update((prev) => {
      const next = new Set(prev);
      next.add(path);
      return next;
    });
  }

  public isBroken(path: string): boolean {
    return this.brokenPaths().has(path);
  }

  public isPdf(item: PendingInboxImageDto): boolean {
    return item.mimeType === 'application/pdf';
  }

  public badgeLabel(item: PendingInboxImageDto): string {
    if (!this.isPdf(item)) return 'Pending';
    return item.pageCount ? `PDF · ${item.pageCount}p` : 'PDF';
  }

  public formatSize(bytes: number | null): string {
    if (bytes === null) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}
