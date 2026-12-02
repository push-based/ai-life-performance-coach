import {
  ChangeDetectionStrategy,
  Component,
  inject,
  viewChild,
} from '@angular/core';
import {
  GraphStore,
  provideGraphStores,
} from '@ai-coach/vault-view-data-access';
import { isGlobalShortcut } from '@ai-coach/vault-view-util';
import { FocusReaderComponent } from '../focus-reader/focus-reader.component.js';
import { GraphCanvasComponent } from '../graph-canvas/graph-canvas.component.js';
import { GraphDetailPanelComponent } from '../graph-detail-panel/graph-detail-panel.component.js';
import { GraphFiltersComponent } from '../graph-filters/graph-filters.component.js';

@Component({
  selector: 'vault-graph-page',
  imports: [
    GraphCanvasComponent,
    GraphFiltersComponent,
    GraphDetailPanelComponent,
    FocusReaderComponent,
  ],
  providers: [provideGraphStores()],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
  templateUrl: './graph-page.component.html',
  styleUrl: './graph-page.component.css',
})
export class GraphPageComponent {
  public readonly store = inject(GraphStore);
  private readonly filters = viewChild(GraphFiltersComponent);
  private readonly canvas = viewChild(GraphCanvasComponent);

  public onSearchSubmit(): void {
    const q = this.store.query().trim();
    if (!q) return;
    const shown = this.store.canvasVisibleIds();
    const hit =
      this.store
        .nodes()
        .find((n) => shown.has(n.id) && this.store.matchesQuery(n)) ??
      this.store.nodes().find((n) => this.store.matchesQuery(n));
    if (!hit) return;
    this.store.expandBookForNode(hit);
    this.store.select(hit.id);
    this.canvas()?.frameNode(hit.id);
  }

  public onKeydown(ev: KeyboardEvent): void {
    if (!isGlobalShortcut(ev)) return;

    if (this.store.focusPage()) {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        this.store.closeFocus();
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        this.store.stepFocusPage(1);
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        this.store.stepFocusPage(-1);
      }
      return;
    }

    const key = ev.key.toLowerCase();
    if (key === 'e') {
      const selPage = this.store.selectedPage();
      if (selPage) {
        ev.preventDefault();
        this.store.openFocus(selPage.chapterId, selPage.page);
        return;
      }
      const sel = this.store.selectedNode();
      if (sel?.distill?.pages.length) {
        ev.preventDefault();
        this.store.openFocus(sel.id, sel.distill.pages[0].page);
        return;
      }
    }

    if (ev.key === 'ArrowRight') {
      if (this.store.selectedPage()) {
        ev.preventDefault();
        this.store.stepSelectedPage(1);
        return;
      }
      const sel = this.store.selectedNode();
      if (sel?.distill?.pages.length) {
        ev.preventDefault();
        this.store.selectPage(sel.id, sel.distill.pages[0].page);
        return;
      }
    }

    if (ev.key === 'ArrowLeft' && this.store.selectedPage()) {
      ev.preventDefault();
      this.store.stepSelectedPage(-1);
      return;
    }

    if (ev.key === '/') {
      ev.preventDefault();
      if (!this.store.filtersOpen()) this.store.toggleFilters();
      setTimeout(() => this.filters()?.focusSearch(), 0);
      return;
    }
    if (key === 'f') {
      this.canvas()?.fitAll();
      return;
    }
    if (ev.key === '+' || ev.key === '=') {
      this.canvas()?.zoomIn();
      return;
    }
    if (ev.key === '-' || ev.key === '_') {
      this.canvas()?.zoomOut();
      return;
    }
    if (ev.key === 'Escape') {
      if (this.store.selectedPage()) {
        this.store.clearSelectedPage();
        return;
      }
      const sel = this.store.selectedNode();
      if (sel?.book) {
        this.store.select(sel.book);
        this.canvas()?.frameNode(sel.book);
        return;
      }
      if (sel) {
        this.store.select(null);
      }
    }
  }
}
