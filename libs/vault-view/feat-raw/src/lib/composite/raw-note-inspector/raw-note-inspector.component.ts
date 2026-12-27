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

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatHumanDate(isoDate: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return `${WEEKDAYS[d.getUTCDay()]}, ${SHORT_MONTHS[month - 1]} ${day}, ${year}`;
}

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
    input.required<(path: string, retry?: number, page?: number) => string>();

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

  public readonly isPendingPdf = computed(
    () => this.pendingItem()?.mimeType === 'application/pdf',
  );

  public readonly pendingPageCount = computed(() => {
    const pending = this.pendingItem();
    if (!pending || pending.mimeType !== 'application/pdf') return 0;
    return pending.pageCount && pending.pageCount > 0 ? pending.pageCount : 1;
  });

  public readonly pendingPages = computed<readonly number[]>(() => {
    const count = this.pendingPageCount();
    if (count <= 1) return [];
    return Array.from({ length: count }, (_, i) => i + 1);
  });

  public readonly activeImagePath = computed(() => {
    const page = this.activePage();
    if (page) return page.path;
    return this.pendingItem()?.path ?? null;
  });

  public readonly activeImageUrl = computed(() => {
    const path = this.activeImagePath();
    if (!path) return null;
    if (this.isPendingPdf()) {
      return this.imageSrc()(path, this.retryCount(), this.pageIndex() + 1);
    }
    return this.imageSrc()(path, this.retryCount());
  });

  public readonly activeImageAlt = computed(() => {
    const note = this.archivedNote();
    if (note) {
      return `Handwritten daily note ${note.date}, page ${this.pageIndex() + 1} of ${note.pages.length}`;
    }
    const pending = this.pendingItem();
    if (!pending) return 'Handwritten note';
    if (pending.mimeType === 'application/pdf') {
      const total = this.pendingPageCount();
      return total > 1
        ? `Pending inbox PDF ${pending.name}, page ${this.pageIndex() + 1} of ${total}`
        : `Pending inbox PDF ${pending.name}`;
    }
    return `Pending inbox photo ${pending.name}`;
  });

  public readonly pageLabel = computed(() => {
    const archived = this.archivedNote();
    const total = archived ? archived.pages.length : this.pendingPageCount();
    return `Page ${this.pageIndex() + 1} / ${total}`;
  });

  public readonly formattedDateSubtitle = computed<string | null>(() => {
    const note = this.archivedNote();
    return note ? formatHumanDate(note.date) : null;
  });

  constructor() {
    effect(() => {
      this.activeImagePath();
      this.pageIndex();
      this.imageError.set(false);
      this.retryCount.set(0);
    });
    effect(() => {
      this.archivedNote();
      this.pendingItem();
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
