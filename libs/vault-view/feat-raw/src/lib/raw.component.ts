import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RawStore, ShellStore } from '@ai-coach/vault-view-data-access';
import {
  ButtonAtomComponent,
  GlassCardAtomComponent,
  SectionCardAtomComponent,
  SegmentedGroupMoleculeComponent,
  StatusPillAtomComponent,
  type SegmentedOption,
} from '@ai-coach/vault-view-ui';
import { isGlobalShortcut } from '@ai-coach/vault-view-util';
import { ArchivedNotesGalleryCompositeComponent } from './composite/archived-notes-gallery/archived-notes-gallery.component.js';
import { PendingInboxStripCompositeComponent } from './composite/pending-inbox-strip/pending-inbox-strip.component.js';
import { RawNoteInspectorCompositeComponent } from './composite/raw-note-inspector/raw-note-inspector.component.js';

@Component({
  selector: 'vault-raw-feature',
  providers: [RawStore],
  imports: [
    ArchivedNotesGalleryCompositeComponent,
    ButtonAtomComponent,
    GlassCardAtomComponent,
    PendingInboxStripCompositeComponent,
    RawNoteInspectorCompositeComponent,
    SectionCardAtomComponent,
    SegmentedGroupMoleculeComponent,
    StatusPillAtomComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
  templateUrl: './raw.component.html',
  styleUrl: './raw.component.css',
})
export class RawFeatureComponent {
  public readonly store = inject(RawStore);
  private readonly shell = inject(ShellStore);
  private readonly doc = inject(DOCUMENT);
  private returnFocusEl: HTMLElement | null = null;

  private readonly searchInput =
    viewChild<ElementRef<HTMLInputElement>>('searchInput');

  public readonly zoomed = signal<boolean>(false);

  public readonly filterOptions = computed<readonly SegmentedOption[]>(() => [
    { value: 'all', label: 'All' },
    { value: 'archived', label: `Archived (${this.store.archived().length})` },
    { value: 'pending', label: `Pending (${this.store.pending().length})` },
  ]);

  public readonly hasSelection = computed(
    () =>
      this.store.selectedArchived() !== null ||
      this.store.selectedPending() !== null,
  );

  public readonly selectedArchivedId = computed(
    () => this.store.selectedArchived()?.id ?? null,
  );

  public readonly selectedPendingPath = computed(
    () => this.store.selectedPending()?.path ?? null,
  );

  public readonly isEmptyVault = computed(
    () =>
      !this.store.loading() &&
      !this.store.error() &&
      this.store.archived().length === 0 &&
      this.store.pending().length === 0,
  );

  public readonly showPendingSection = computed(() => {
    const tab = this.store.filterTab();
    if (tab === 'archived') return false;
    return this.store.filteredPending().length > 0;
  });

  public readonly showArchivedSection = computed(() => {
    const tab = this.store.filterTab();
    if (tab === 'pending') return false;
    return this.store.monthGroups().length > 0;
  });

  public readonly imageSrc = (path: string, retry = 0): string =>
    this.store.imageUrl(path, retry);

  public onSearchInput(ev: Event): void {
    const value = (ev.target as HTMLInputElement | null)?.value ?? '';
    this.store.setSearchQuery(value);
  }

  public onSelectArchived(id: string): void {
    this.captureFocusOrigin();
    this.zoomed.set(false);
    this.store.selectArchived(id);
  }

  public onSelectPending(path: string): void {
    this.captureFocusOrigin();
    this.zoomed.set(false);
    this.store.selectPending(path);
  }

  public onCloseInspector(): void {
    this.zoomed.set(false);
    this.store.clearSelection();
    const target = this.returnFocusEl;
    this.returnFocusEl = null;
    if (target && target.isConnected) {
      target.focus();
    }
  }

  private captureFocusOrigin(): void {
    if (
      !this.hasSelection() &&
      typeof HTMLElement !== 'undefined' &&
      this.doc.activeElement instanceof HTMLElement
    ) {
      this.returnFocusEl = this.doc.activeElement;
    }
  }

  public onToggleZoom(): void {
    this.zoomed.update((v) => !v);
  }

  public onKeydown(ev: KeyboardEvent): void {
    if (ev.key === 'Escape') {
      if (this.shell.present()) return;
      if (this.hasSelection()) {
        ev.preventDefault();
        this.onCloseInspector();
      } else if (this.store.searchQuery()) {
        ev.preventDefault();
        this.store.clearSearch();
      }
      return;
    }
    if (!isGlobalShortcut(ev)) return;
    if (ev.key === '/') {
      ev.preventDefault();
      this.searchInput()?.nativeElement.focus();
      return;
    }
    if (!this.hasSelection()) return;
    if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      this.store.stepSelection(-1);
    } else if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      this.store.stepSelection(1);
    } else if (ev.key === 'ArrowLeft' && this.store.selectedArchived()) {
      ev.preventDefault();
      this.store.stepPage(-1);
    } else if (ev.key === 'ArrowRight' && this.store.selectedArchived()) {
      ev.preventDefault();
      this.store.stepPage(1);
    } else if (ev.key === 'z' || ev.key === 'Z') {
      ev.preventDefault();
      this.onToggleZoom();
    }
  }
}
