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
import { ButtonAtomComponent } from '@ai-coach/vault-view-ui';
import { isGlobalShortcut } from '@ai-coach/vault-view-util';
import { FocusReaderSmartComponent } from './smart/focus-reader/focus-reader.component.js';
import { GraphCanvasSmartComponent } from './smart/graph-canvas/graph-canvas.component.js';
import { GraphDetailPanelSmartComponent } from './smart/graph-detail-panel/graph-detail-panel.component.js';
import { GraphFiltersSmartComponent } from './smart/graph-filters/graph-filters.component.js';

@Component({
  selector: 'vault-graph-feature',
  imports: [
    ButtonAtomComponent,
    GraphCanvasSmartComponent,
    GraphFiltersSmartComponent,
    GraphDetailPanelSmartComponent,
    FocusReaderSmartComponent,
  ],
  providers: [provideGraphStores()],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
  templateUrl: './graph.component.html',
  styleUrl: './graph.component.css',
})
export class GraphFeatureComponent {
  public readonly store = inject(GraphStore);
  private readonly filters = viewChild(GraphFiltersSmartComponent);
  private readonly canvas = viewChild(GraphCanvasSmartComponent);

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
    this.store.expandContainerForNode(hit);
    this.store.select(hit.id);
    this.canvas()?.frameNode(hit.id);
  }

  public onKeydown(ev: KeyboardEvent): void {
    if (!isGlobalShortcut(ev)) return;

    if (this.store.focusPage()) {
      if (ev.key === 'Escape') {
        if (this.hasOpenPopover()) return;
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
      if (sel?.course) {
        this.store.select(sel.course);
        this.canvas()?.frameNode(sel.course);
        return;
      }
      if (sel) {
        const parentProject = this.store.parentProjectId(sel);
        if (parentProject) {
          this.store.select(parentProject);
          this.canvas()?.frameNode(parentProject);
          return;
        }
        this.store.select(null);
      }
    }
  }

  private hasOpenPopover(): boolean {
    if (typeof document === 'undefined') return false;
    try {
      return Boolean(document.querySelector(':popover-open'));
    } catch {
      return false;
    }
  }
}
