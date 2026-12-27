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
import { RawUploadFeedbackCompositeComponent } from './composite/raw-upload-feedback/raw-upload-feedback.component.js';

@Component({
  selector: 'vault-raw-feature',
  providers: [RawStore],
  imports: [
    ArchivedNotesGalleryCompositeComponent,
    ButtonAtomComponent,
    GlassCardAtomComponent,
    PendingInboxStripCompositeComponent,
    RawNoteInspectorCompositeComponent,
    RawUploadFeedbackCompositeComponent,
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
  private readonly fileInput =
    viewChild<ElementRef<HTMLInputElement>>('fileInput');

  public readonly zoomed = signal<boolean>(false);
  public readonly dragActive = signal<boolean>(false);
  private dragDepth = 0;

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

  public readonly imageSrc = (path: string, retry = 0, page?: number): string =>
    this.store.imageUrl(path, retry, page);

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

  public onPickFiles(): void {
    const input = this.fileInput()?.nativeElement;
    if (!input) return;
    input.value = '';
    input.click();
  }

  public onFileInputChange(ev: Event): void {
    const input = ev.target as HTMLInputElement | null;
    const files = input?.files ? Array.from(input.files) : [];
    if (files.length > 0) {
      void this.store.uploadFiles(files);
    }
    if (input) input.value = '';
  }

  public onDragEnter(ev: DragEvent): void {
    if (!this.hasDraggedFiles(ev)) return;
    ev.preventDefault();
    this.dragDepth += 1;
    this.dragActive.set(true);
  }

  public onDragOver(ev: DragEvent): void {
    if (!this.hasDraggedFiles(ev)) return;
    ev.preventDefault();
    if (ev.dataTransfer) {
      ev.dataTransfer.dropEffect = 'copy';
    }
  }

  public onDragLeave(ev: DragEvent): void {
    if (!this.dragActive()) return;
    ev.preventDefault();
    this.dragDepth = Math.max(0, this.dragDepth - 1);
    if (this.dragDepth === 0) {
      this.dragActive.set(false);
    }
  }

  public onDrop(ev: DragEvent): void {
    ev.preventDefault();
    this.dragDepth = 0;
    this.dragActive.set(false);
    const files = ev.dataTransfer?.files
      ? Array.from(ev.dataTransfer.files)
      : [];
    if (files.length > 0) {
      void this.store.uploadFiles(files);
    }
  }

  private hasDraggedFiles(ev: DragEvent): boolean {
    const types = ev.dataTransfer?.types;
    return Boolean(types && Array.from(types).includes('Files'));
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
    } else if (ev.key === 'ArrowLeft' && this.store.activePageCount() > 1) {
      ev.preventDefault();
      this.store.stepPage(-1);
    } else if (ev.key === 'ArrowRight' && this.store.activePageCount() > 1) {
      ev.preventDefault();
      this.store.stepPage(1);
    } else if (ev.key === 'z' || ev.key === 'Z') {
      ev.preventDefault();
      this.onToggleZoom();
    }
  }
}
