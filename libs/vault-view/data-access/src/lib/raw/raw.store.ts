import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ShellStore } from '../shell/shell.store.js';
import { RawApi } from './raw.api.js';
import type {
  PendingInboxImageDto,
  RawHandwrittenNoteDto,
  RawViewDto,
} from './raw.dto.js';

export type RawFilterTab = 'all' | 'archived' | 'pending';

export type RawSelection =
  { kind: 'archived'; id: string } | { kind: 'pending'; path: string } | null;

export interface RawMonthGroup {
  monthKey: string;
  label: string;
  notes: RawHandwrittenNoteDto[];
}

export interface RawUploadProgress {
  completed: number;
  total: number;
}

export const MAX_RAW_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_RAW_PDF_UPLOAD_BYTES = 25 * 1024 * 1024;
export const ALLOWED_RAW_UPLOAD_EXTENSIONS = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.pdf',
] as const;

function isPdfFilename(filename: string): boolean {
  return filename.trim().toLowerCase().endsWith('.pdf');
}

function hasAllowedUploadExtension(filename: string): boolean {
  const lower = filename.trim().toLowerCase();
  return ALLOWED_RAW_UPLOAD_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

function extractHttpError(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null && 'error' in err) {
    const body = (err as { error?: unknown }).error;
    if (
      typeof body === 'object' &&
      body !== null &&
      'error' in body &&
      typeof (body as { error?: unknown }).error === 'string'
    ) {
      return (body as { error: string }).error;
    }
    if (typeof body === 'string' && body.trim()) return body.trim();
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-');
  const idx = Number(month) - 1;
  const name = MONTH_NAMES[idx];
  return name && year ? `${name} ${year}` : monthKey;
}

@Injectable()
export class RawStore {
  private readonly api = inject(RawApi);
  private readonly shell = inject(ShellStore);

  public readonly loading = signal<boolean>(true);
  public readonly error = signal<string | null>(null);
  public readonly data = signal<RawViewDto | null>(null);
  public readonly filterTab = signal<RawFilterTab>('all');
  public readonly searchQuery = signal<string>('');
  public readonly selection = signal<RawSelection>(null);
  public readonly pageIndex = signal<number>(0);
  public readonly uploading = signal<boolean>(false);
  public readonly uploadProgress = signal<RawUploadProgress | null>(null);
  public readonly uploadErrors = signal<readonly string[]>([]);
  public readonly uploadSuccess = signal<string | null>(null);

  public readonly vaultName = computed(() => this.data()?.vaultName ?? '');
  public readonly archived = computed(() => this.data()?.archived ?? []);
  public readonly pending = computed(() => this.data()?.pending ?? []);

  public readonly totalPages = computed(() =>
    this.archived().reduce((sum, n) => sum + n.pages.length, 0),
  );

  public readonly filteredArchived = computed<RawHandwrittenNoteDto[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.archived();
    if (!q) return list;
    return list.filter(
      (n) =>
        n.date.toLowerCase().includes(q) ||
        n.title.toLowerCase().includes(q) ||
        n.transcription.toLowerCase().includes(q) ||
        n.distilledLinks.some(
          (l) =>
            l.title.toLowerCase().includes(q) ||
            l.path.toLowerCase().includes(q),
        ),
    );
  });

  public readonly filteredPending = computed<PendingInboxImageDto[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.pending();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.path.toLowerCase().includes(q),
    );
  });

  public readonly monthGroups = computed<RawMonthGroup[]>(() => {
    const groups = new Map<string, RawHandwrittenNoteDto[]>();
    for (const note of this.filteredArchived()) {
      const monthKey = note.date.slice(0, 7);
      const list = groups.get(monthKey) ?? [];
      list.push(note);
      groups.set(monthKey, list);
    }
    return [...groups.entries()].map(([monthKey, notes]) => ({
      monthKey,
      label: formatMonthLabel(monthKey),
      notes,
    }));
  });

  public readonly selectedArchived = computed<RawHandwrittenNoteDto | null>(
    () => {
      const sel = this.selection();
      if (!sel || sel.kind !== 'archived') return null;
      return this.archived().find((n) => n.id === sel.id) ?? null;
    },
  );

  public readonly selectedPending = computed<PendingInboxImageDto | null>(
    () => {
      const sel = this.selection();
      if (!sel || sel.kind !== 'pending') return null;
      return this.pending().find((p) => p.path === sel.path) ?? null;
    },
  );

  public readonly activePageCount = computed(() => {
    const note = this.selectedArchived();
    if (note) return note.pages.length;
    const pending = this.selectedPending();
    if (pending && pending.pageCount && pending.pageCount > 1) {
      return pending.pageCount;
    }
    return 0;
  });

  public readonly clampedPageIndex = computed(() => {
    const count = this.activePageCount();
    if (count === 0) return 0;
    return Math.min(Math.max(0, this.pageIndex()), count - 1);
  });

  constructor() {
    effect(() => {
      this.shell.refreshCount();
      void this.refresh();
    });
  }

  public async refresh(opts?: { silent?: boolean }): Promise<void> {
    if (!opts?.silent) {
      this.loading.set(true);
    }
    this.error.set(null);
    try {
      const dto = await firstValueFrom(this.api.getRaw());
      this.data.set(dto);
      const sel = this.selection();
      if (
        sel?.kind === 'archived' &&
        !dto.archived.some((n) => n.id === sel.id)
      ) {
        this.selection.set(null);
      }
      if (
        sel?.kind === 'pending' &&
        !dto.pending.some((p) => p.path === sel.path)
      ) {
        this.selection.set(null);
      }
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'Failed to load raw notes',
      );
    } finally {
      this.loading.set(false);
    }
  }

  public dismissUploadFeedback(): void {
    this.uploadErrors.set([]);
    this.uploadSuccess.set(null);
  }

  public async uploadFiles(files: readonly File[]): Promise<void> {
    if (files.length === 0 || this.uploading()) return;
    this.uploadErrors.set([]);
    this.uploadSuccess.set(null);

    const errors: string[] = [];
    const valid: File[] = [];

    for (const file of files) {
      const name = file.name.trim();
      if (!name || !hasAllowedUploadExtension(name)) {
        errors.push(
          `${file.name || 'Unnamed file'}: unsupported format (use .png, .jpg, .jpeg, .webp, or .pdf).`,
        );
        continue;
      }
      if (file.size === 0) {
        errors.push(`${name}: file is empty.`);
        continue;
      }
      const isPdf = isPdfFilename(name);
      const maxBytes = isPdf ? MAX_RAW_PDF_UPLOAD_BYTES : MAX_RAW_UPLOAD_BYTES;
      if (file.size > maxBytes) {
        const limitLabel = isPdf ? '25 MiB PDF' : '10 MiB image';
        errors.push(`${name}: exceeds the ${limitLabel} upload limit.`);
        continue;
      }
      valid.push(file);
    }

    if (valid.length === 0) {
      this.uploadErrors.set(errors);
      return;
    }

    this.uploading.set(true);
    this.uploadProgress.set({ completed: 0, total: valid.length });
    let uploadedCount = 0;

    try {
      for (let i = 0; i < valid.length; i++) {
        const file = valid[i];
        try {
          const buffer = await file.arrayBuffer();
          const dataBase64 = bytesToBase64(new Uint8Array(buffer));
          await firstValueFrom(
            this.api.uploadInboxImage({
              filename: file.name,
              dataBase64,
            }),
          );
          uploadedCount += 1;
        } catch (err) {
          errors.push(
            `${file.name}: ${extractHttpError(err, 'upload failed')}`,
          );
        }
        this.uploadProgress.set({ completed: i + 1, total: valid.length });
      }
    } finally {
      this.uploading.set(false);
      this.uploadProgress.set(null);
    }

    this.uploadErrors.set(errors);
    if (uploadedCount > 0) {
      this.uploadSuccess.set(
        uploadedCount === 1
          ? 'Uploaded 1 file to 0.Inbox/.'
          : `Uploaded ${uploadedCount} files to 0.Inbox/.`,
      );
      await this.refresh({ silent: true });
    }
  }

  public setFilterTab(tab: string): void {
    if (tab === 'all' || tab === 'archived' || tab === 'pending') {
      this.filterTab.set(tab);
    }
  }

  public setSearchQuery(query: string): void {
    this.searchQuery.set(query);
  }

  public clearSearch(): void {
    this.searchQuery.set('');
  }

  public selectArchived(id: string): void {
    this.selection.set({ kind: 'archived', id });
    this.pageIndex.set(0);
  }

  public selectPending(path: string): void {
    this.selection.set({ kind: 'pending', path });
    this.pageIndex.set(0);
  }

  public clearSelection(): void {
    this.selection.set(null);
    this.pageIndex.set(0);
  }

  public setPageIndex(index: number): void {
    const count = this.activePageCount();
    if (count === 0) {
      this.pageIndex.set(0);
      return;
    }
    this.pageIndex.set(Math.min(Math.max(0, index), count - 1));
  }

  public stepPage(delta: -1 | 1): void {
    this.setPageIndex(this.clampedPageIndex() + delta);
  }

  public stepSelection(delta: -1 | 1): void {
    const sel = this.selection();
    if (!sel) return;
    if (sel.kind === 'archived') {
      const list = this.filteredArchived();
      const idx = list.findIndex((n) => n.id === sel.id);
      if (idx === -1) return;
      const next = list[idx + delta];
      if (next) this.selectArchived(next.id);
    } else {
      const list = this.filteredPending();
      const idx = list.findIndex((p) => p.path === sel.path);
      if (idx === -1) return;
      const next = list[idx + delta];
      if (next) this.selectPending(next.path);
    }
  }

  public imageUrl(path: string, retry = 0, page?: number): string {
    return this.api.imageUrl(path, retry, page);
  }
}
