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

  public readonly clampedPageIndex = computed(() => {
    const note = this.selectedArchived();
    if (!note || note.pages.length === 0) return 0;
    return Math.min(Math.max(0, this.pageIndex()), note.pages.length - 1);
  });

  constructor() {
    effect(() => {
      this.shell.refreshCount();
      void this.refresh();
    });
  }

  public async refresh(): Promise<void> {
    this.loading.set(true);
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
    const note = this.selectedArchived();
    if (!note || note.pages.length === 0) {
      this.pageIndex.set(0);
      return;
    }
    this.pageIndex.set(Math.min(Math.max(0, index), note.pages.length - 1));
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

  public imageUrl(path: string, retry = 0): string {
    return this.api.imageUrl(path, retry);
  }
}
