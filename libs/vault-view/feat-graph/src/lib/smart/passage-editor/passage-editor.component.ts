import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  type ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { GraphStore } from '@ai-coach/vault-view-data-access';
import {
  parsePageBlocks,
  parsePageFootnotes,
  splitPageSummary,
  type DistillMarkOp,
} from '@ai-coach/vault-view-util';
import { SummaryEditorCompositeComponent } from '../../composite/summary-editor/summary-editor.component.js';

interface SelectionBox {
  start: number;
  end: number;
  left: number;
  top: number;
}

interface FootnoteTooltip {
  id: string;
  label: string;
  text: string;
  left: number;
  top: number;
}

@Component({
  selector: 'vault-passage-editor-smart',
  imports: [SummaryEditorCompositeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:selectionchange)': 'onSelectionChange()',
    '(window:scroll)': 'onSelectionChange()',
    '(document:keydown)': 'onKeydown($event)',
  },
  templateUrl: './passage-editor.component.html',
  styleUrl: './passage-editor.component.css',
})
export class PassageEditorSmartComponent {
  public readonly store = inject(GraphStore);
  public readonly chapterId = input.required<string>();
  public readonly page = input.required<number>();
  public readonly large = input(false);
  public readonly showSummary = input(true);

  public readonly loading = signal(false);
  public readonly selection = signal<SelectionBox | null>(null);
  public readonly activeFootnote = signal<FootnoteTooltip | null>(null);
  public readonly skeletonWidths = [100, 92, 96, 70, 98, 88, 60];

  private readonly readerRef = viewChild<ElementRef<HTMLElement>>('readerEl');

  public readonly pageData = computed(() =>
    this.store.cachedPage(this.chapterId(), this.page()),
  );

  public readonly pageSummary = computed(() => {
    const data = this.pageData();
    return data ? splitPageSummary(data.text) : null;
  });

  public readonly footnotes = computed<Record<string, string>>(() => {
    const data = this.pageData();
    if (!data) return {};
    return {
      ...parsePageFootnotes(data.text),
      ...(data.footnotes ?? {}),
    };
  });

  public readonly blocks = computed(() => {
    const data = this.pageData();
    return data ? parsePageBlocks(data.text) : [];
  });

  public readonly saveSummaryFn = (text: string): Promise<boolean> =>
    this.store.savePageSummary(this.chapterId(), this.page(), text);

  public assetUrl(path: string): string {
    return `/vault-asset?path=${encodeURIComponent(path)}`;
  }

  constructor() {
    effect(() => {
      const id = this.chapterId();
      const p = this.page();
      this.selection.set(null);
      this.activeFootnote.set(null);
      if (this.store.cachedPage(id, p)) {
        this.loading.set(false);
        return;
      }
      this.loading.set(true);
      void this.store.loadPage(id, p).finally(() => {
        if (this.chapterId() === id && this.page() === p) {
          this.loading.set(false);
        }
      });
    });
  }

  public onSelectionChange(): void {
    const root = this.readerRef()?.nativeElement;
    if (!root) {
      this.selection.set(null);
      return;
    }
    const sel = globalThis.getSelection?.();
    if (!sel || sel.isCollapsed || !sel.rangeCount) {
      this.selection.set(null);
      return;
    }
    const range = sel.getRangeAt(0);
    if (!root.contains(range.commonAncestorContainer)) {
      this.selection.set(null);
      return;
    }
    const spans = Array.from(
      root.querySelectorAll<HTMLElement>('span[data-s]'),
    ).filter((s) => range.intersectsNode(s));
    if (!spans.length) {
      this.selection.set(null);
      return;
    }
    const first = spans[0];
    const last = spans[spans.length - 1];
    const start =
      Number(first.dataset['s']) +
      (first.contains(range.startContainer) ? range.startOffset : 0);
    const end =
      Number(last.dataset['s']) +
      (last.contains(range.endContainer)
        ? range.endOffset
        : (last.textContent?.length ?? 0));
    if (end <= start) {
      this.selection.set(null);
      return;
    }
    const rect = range.getBoundingClientRect();
    const toolbarWidth = 260;
    const winW = globalThis.innerWidth || 1280;
    this.selection.set({
      start,
      end,
      left: Math.max(
        8,
        Math.min(
          winW - toolbarWidth - 8,
          rect.left + rect.width / 2 - toolbarWidth / 2,
        ),
      ),
      top: Math.max(8, rect.top - 52),
    });
  }

  public showFootnote(id: string, label: string, ev: Event): void {
    const text = this.footnotes()[id];
    if (!text) return;
    const el = ev.currentTarget as HTMLElement | null;
    const rect = el?.getBoundingClientRect();
    const tooltipWidth = 340;
    const winW = globalThis.innerWidth || 1280;
    const left = rect
      ? Math.max(
          12,
          Math.min(
            winW - tooltipWidth - 12,
            rect.left + rect.width / 2 - tooltipWidth / 2,
          ),
        )
      : 12;
    const top = rect ? rect.bottom + 8 : 48;
    this.activeFootnote.set({ id, label, text, left, top });
  }

  public hideFootnote(id: string): void {
    if (this.activeFootnote()?.id === id) {
      this.activeFootnote.set(null);
    }
  }

  public onKeydown(ev: KeyboardEvent): void {
    if (ev.key === 'Escape' && this.activeFootnote()) {
      this.activeFootnote.set(null);
      return;
    }
    if (!this.selection()) return;
    if (
      ev.target instanceof HTMLInputElement ||
      ev.target instanceof HTMLTextAreaElement ||
      ev.metaKey ||
      ev.ctrlKey ||
      ev.altKey
    ) {
      return;
    }
    const key = ev.key.toLowerCase();
    if (key === 'b' || key === 'h' || key === 'x') {
      ev.preventDefault();
      void this.applyMark(
        key === 'b' ? 'bold' : key === 'h' ? 'highlight' : 'clear',
      );
    }
  }

  public async applyMark(op: DistillMarkOp): Promise<void> {
    const sel = this.selection();
    if (!sel) return;
    globalThis.getSelection?.()?.removeAllRanges();
    this.selection.set(null);
    await this.store.markPassage(
      this.chapterId(),
      this.page(),
      sel.start,
      sel.end,
      op,
    );
  }
}
