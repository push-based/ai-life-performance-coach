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
  PendingInboxImageDto,
  RawHandwrittenNoteDto,
} from '@ai-coach/vault-view-data-access';
import {
  ButtonAtomComponent,
  EyebrowAtomComponent,
  NoteLinksMoleculeComponent,
  PagerMoleculeComponent,
  SectionCardAtomComponent,
  StatusPillAtomComponent,
  TagAtomComponent,
} from '@ai-coach/vault-view-ui';

@Component({
  selector: 'vault-raw-note-inspector',
  imports: [
    ButtonAtomComponent,
    EyebrowAtomComponent,
    NoteLinksMoleculeComponent,
    PagerMoleculeComponent,
    SectionCardAtomComponent,
    StatusPillAtomComponent,
    TagAtomComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './raw-note-inspector.component.html',
  styleUrl: './raw-note-inspector.component.css',
})
export class RawNoteInspectorCompositeComponent {
  public readonly vaultName = input.required<string>();
  public readonly archivedNote = input<RawHandwrittenNoteDto | null>(null);
  public readonly pendingItem = input<PendingInboxImageDto | null>(null);
  public readonly pageIndex = input<number>(0);
  public readonly zoomed = input<boolean>(false);
  public readonly imageSrc =
    input.required<(path: string, retry?: number) => string>();

  public readonly closed = output<void>();
  public readonly pageChange = output<number>();
  public readonly prevPage = output<void>();
  public readonly nextPage = output<void>();
  public readonly zoomToggle = output<void>();

  public readonly imageError = signal<boolean>(false);
  public readonly retryCount = signal<number>(0);
  public readonly brokenThumbs = signal<ReadonlySet<string>>(new Set());

  public readonly activePage = computed(() => {
    const note = this.archivedNote();
    if (!note || note.pages.length === 0) return null;
    const idx = Math.min(Math.max(0, this.pageIndex()), note.pages.length - 1);
    return note.pages[idx] ?? null;
  });

  public readonly activeImagePath = computed(() => {
    const page = this.activePage();
    if (page) return page.path;
    return this.pendingItem()?.path ?? null;
  });

  public readonly activeImageUrl = computed(() => {
    const path = this.activeImagePath();
    if (!path) return null;
    return this.imageSrc()(path, this.retryCount());
  });

  public readonly activeImageAlt = computed(() => {
    const note = this.archivedNote();
    if (note) {
      return `Handwritten daily note ${note.date}, page ${this.pageIndex() + 1} of ${note.pages.length}`;
    }
    const pending = this.pendingItem();
    return pending ? `Pending inbox photo ${pending.name}` : 'Handwritten note';
  });

  public readonly pageLabel = computed(() => {
    const total = this.archivedNote()?.pages.length ?? 0;
    return `Page ${this.pageIndex() + 1} / ${total}`;
  });

  constructor() {
    effect(() => {
      this.activeImagePath();
      this.imageError.set(false);
      this.retryCount.set(0);
    });
    effect(() => {
      this.archivedNote();
      this.brokenThumbs.set(new Set());
    });
  }

  public onImageError(): void {
    this.imageError.set(true);
  }

  public onRetryImage(): void {
    this.imageError.set(false);
    this.retryCount.update((n) => n + 1);
  }

  public onThumbError(path: string): void {
    this.brokenThumbs.update((prev) => {
      const next = new Set(prev);
      next.add(path);
      return next;
    });
  }

  public isThumbBroken(path: string): boolean {
    return this.brokenThumbs().has(path);
  }

  public bucketTag(notePath: string): string {
    const first = notePath.split('/')[0] ?? '';
    return first.replace(/^\d+\./, '') || 'Note';
  }

  public formatSize(bytes: number | null): string {
    if (bytes === null) return 'Unknown size';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}
