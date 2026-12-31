import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  Injector,
  viewChild,
} from '@angular/core';
import {
  type ReadingFormatFilter,
  type ReadingStatusFilter,
  ReadingStore,
  type ReadingTrackFilter,
} from '@askesis/vault-view-data-access';
import {
  ButtonAtomComponent,
  SectionCardAtomComponent,
  SegmentedGroupMoleculeComponent,
  type SegmentedOption,
} from '@askesis/vault-view-ui';
import { isGlobalShortcut } from '@askesis/vault-view-util';
import { ReadingEmptyStateCompositeComponent } from './composite/empty-state/empty-state.component.js';
import { ReadingProfileBannerCompositeComponent } from './composite/profile-banner/profile-banner.component.js';
import { ReadingInspectorCompositeComponent } from './composite/reading-inspector/reading-inspector.component.js';
import { ReadingShelfListCompositeComponent } from './composite/shelf-list/shelf-list.component.js';

const STATUS_CHIPS: readonly {
  value: ReadingStatusFilter;
  label: string;
}[] = [
  { value: 'all', label: 'All' },
  { value: 'reading', label: 'Reading' },
  { value: 'planned', label: 'Planned' },
  { value: 'read', label: 'Read' },
  { value: 'paused', label: 'Paused' },
  { value: 'dropped', label: 'Dropped' },
];

@Component({
  selector: 'vault-reading-feature',
  providers: [ReadingStore],
  imports: [
    ButtonAtomComponent,
    ReadingEmptyStateCompositeComponent,
    ReadingInspectorCompositeComponent,
    ReadingProfileBannerCompositeComponent,
    ReadingShelfListCompositeComponent,
    SectionCardAtomComponent,
    SegmentedGroupMoleculeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
  templateUrl: './reading.component.html',
  styleUrl: './reading.component.css',
})
export class ReadingFeatureComponent {
  public readonly store = inject(ReadingStore);
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  private readonly searchInput =
    viewChild<ElementRef<HTMLInputElement>>('searchInput');

  public readonly statusChips = STATUS_CHIPS;
  private lastSelectedPath: string | null = null;

  public readonly trackOptions = computed<readonly SegmentedOption[]>(() => {
    const counts = this.store.trackCounts();
    return [
      { value: 'all', label: `All (${counts.all})` },
      { value: 'growth', label: `Growth (${counts.growth})` },
      { value: 'fun', label: `Fun (${counts.fun})` },
    ];
  });

  public readonly isCompletelyEmpty = computed(
    () =>
      !this.store.loading() &&
      !this.store.error() &&
      this.store.profile() === null &&
      this.store.items().length === 0,
  );

  public readonly isFilteredEmpty = computed(
    () =>
      !this.store.loading() &&
      !this.store.error() &&
      this.store.items().length > 0 &&
      this.store.filteredItems().length === 0,
  );

  public readonly hasSelection = computed(
    () => this.store.selectedItem() !== null,
  );

  public onTrackChange(value: string): void {
    this.store.setTrackFilter(value as ReadingTrackFilter);
  }

  public onYearChange(ev: Event): void {
    const value = (ev.target as HTMLSelectElement).value;
    this.store.setYearFilter(value);
  }

  public onCategoryChange(ev: Event): void {
    const value = (ev.target as HTMLSelectElement).value;
    this.store.setCategoryFilter(value);
  }

  public onFormatChange(ev: Event): void {
    const value = (ev.target as HTMLSelectElement).value as ReadingFormatFilter;
    this.store.setFormatFilter(value);
  }

  public onSearchInput(ev: Event): void {
    const value = (ev.target as HTMLInputElement).value;
    this.store.setSearchQuery(value);
  }

  public clearSearch(): void {
    this.store.setSearchQuery('');
    this.searchInput()?.nativeElement.focus();
  }

  public clearAllFilters(): void {
    this.store.clearFilters();
    this.searchInput()?.nativeElement.focus();
  }

  public onSelectItem(path: string): void {
    this.lastSelectedPath = path;
    this.store.selectItem(path);
    afterNextRender(
      () => {
        this.doc.querySelector<HTMLElement>('.inspector-title')?.focus();
      },
      { injector: this.injector },
    );
  }

  public closeInspector(): void {
    const restorePath = this.lastSelectedPath ?? this.store.selectedPath();
    this.store.selectItem(null);
    if (restorePath) {
      const escaped = restorePath.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      const trigger = this.doc.querySelector<HTMLButtonElement>(
        `button[data-reading-path="${escaped}"]`,
      );
      trigger?.focus();
    }
  }

  public onKeydown(ev: KeyboardEvent): void {
    const searchEl = this.searchInput()?.nativeElement;
    if (ev.key === '/' && isGlobalShortcut(ev)) {
      ev.preventDefault();
      searchEl?.focus();
      return;
    }
    if (ev.key === 'Escape') {
      if (
        this.doc.activeElement === searchEl &&
        this.store.searchQuery().length > 0
      ) {
        ev.preventDefault();
        this.store.setSearchQuery('');
        return;
      }
      if (this.hasSelection()) {
        ev.preventDefault();
        this.closeInspector();
      }
    }
  }
}
