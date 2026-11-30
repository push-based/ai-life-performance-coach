import { Component, inject, viewChild } from '@angular/core';
import { GraphStore } from '@ai-coach/vault-view-data-access';
import { isGlobalShortcut } from '@ai-coach/vault-view-util';
import { FocusReaderComponent } from './focus-reader.component.js';
import { GraphCanvasComponent } from './graph-canvas.component.js';
import { GraphDetailPanelComponent } from './graph-detail-panel.component.js';
import { GraphFiltersComponent } from './graph-filters.component.js';

@Component({
  selector: 'vault-graph-page',
  imports: [
    GraphCanvasComponent,
    GraphFiltersComponent,
    GraphDetailPanelComponent,
    FocusReaderComponent,
  ],
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
  template: `
    <vault-graph-canvas />

    <button
      type="button"
      class="icon-btn glass filters-toggle hide-present"
      [class.open]="_store.filtersOpen()"
      [attr.aria-pressed]="_store.filtersOpen()"
      title="Toggle filters (/)"
      (click)="_store.toggleFilters()"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 6h16M7 12h10M10 18h4" />
      </svg>
      <span class="txt">Filters</span>
    </button>

    @if (_store.filtersOpen()) {
      <div class="filters-dock hide-present">
        <vault-graph-filters (searchSubmit)="onSearchSubmit()" />
      </div>
    }

    @if (_store.error(); as err) {
      <div class="glass error-banner" role="alert">{{ err }}</div>
    }

    <div class="detail-dock">
      <vault-graph-detail-panel />
    </div>

    <vault-focus-reader />

    @if (_store.toast(); as t) {
      <div class="toast glass" [class]="t.kind" role="status">{{ t.text }}</div>
    }
  `,
  styleUrl: './graph-page.component.css',
})
export class GraphPageComponent {
  public readonly _store = inject(GraphStore);
  private readonly filters = viewChild(GraphFiltersComponent);
  private readonly canvas = viewChild(GraphCanvasComponent);

  public onSearchSubmit(): void {
    const q = this._store.query().trim();
    if (!q) return;
    const shown = this._store.canvasVisibleIds();
    const hit =
      this._store
        .nodes()
        .find((n) => shown.has(n.id) && this._store.matchesQuery(n)) ??
      this._store.nodes().find((n) => this._store.matchesQuery(n));
    if (!hit) return;
    this._store.expandBookForNode(hit);
    this._store.select(hit.id);
    this.canvas()?.frameNode(hit.id);
  }

  public onKeydown(ev: KeyboardEvent): void {
    if (!isGlobalShortcut(ev)) return;

    if (this._store.focusPage()) {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        this._store.closeFocus();
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        this._store.stepFocusPage(1);
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        this._store.stepFocusPage(-1);
      }
      return;
    }

    const key = ev.key.toLowerCase();
    if (key === 'e') {
      const selPage = this._store.selectedPage();
      if (selPage) {
        ev.preventDefault();
        this._store.openFocus(selPage.chapterId, selPage.page);
        return;
      }
      const sel = this._store.selectedNode();
      if (sel?.distill?.pages.length) {
        ev.preventDefault();
        this._store.openFocus(sel.id, sel.distill.pages[0].page);
        return;
      }
    }

    if (ev.key === 'ArrowRight') {
      if (this._store.selectedPage()) {
        ev.preventDefault();
        this._store.stepSelectedPage(1);
        return;
      }
      const sel = this._store.selectedNode();
      if (sel?.distill?.pages.length) {
        ev.preventDefault();
        this._store.selectPage(sel.id, sel.distill.pages[0].page);
        return;
      }
    }

    if (ev.key === 'ArrowLeft' && this._store.selectedPage()) {
      ev.preventDefault();
      this._store.stepSelectedPage(-1);
      return;
    }

    if (ev.key === '/') {
      ev.preventDefault();
      if (!this._store.filtersOpen()) this._store.toggleFilters();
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
      if (this._store.selectedPage()) {
        this._store.clearSelectedPage();
        return;
      }
      const sel = this._store.selectedNode();
      if (sel?.book) {
        this._store.select(sel.book);
        this.canvas()?.frameNode(sel.book);
        return;
      }
      if (sel) {
        this._store.select(null);
      }
    }
  }
}
