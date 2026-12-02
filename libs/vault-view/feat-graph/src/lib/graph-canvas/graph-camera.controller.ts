import { computed, signal } from '@angular/core';
import {
  boxAround,
  chapterRingOf,
  computePageRing,
  computeViewport,
  interpolateView,
  viewForBox,
  zoomAroundPoint,
  type GraphCameraView,
  type GraphPoint,
  type GraphPositionedPoint,
} from '@ai-coach/vault-view-util';

interface DragState {
  startX: number;
  startY: number;
  viewX: number;
  viewY: number;
  moved: boolean;
}

export class GraphCameraController {
  public readonly view = signal<GraphCameraView>({ x: 0, y: 0, k: 1 });
  public readonly isDragging = signal(false);
  public readonly viewportSize = signal({
    w: globalThis.innerWidth || 1280,
    h: globalThis.innerHeight || 800,
  });

  public readonly cameraTransform = computed(() => {
    const v = this.view();
    return `translate(${v.x},${v.y}) scale(${v.k})`;
  });

  private drag: DragState | null = null;
  private flightId = 0;

  public didDragMove(): boolean {
    return Boolean(this.drag?.moved);
  }

  public onPointerDown(ev: PointerEvent): void {
    this.flightId++;
    const v = this.view();
    this.drag = {
      startX: ev.clientX,
      startY: ev.clientY,
      viewX: v.x,
      viewY: v.y,
      moved: false,
    };
  }

  public onPointerMove(ev: PointerEvent, onDragStart: () => void): void {
    if (!this.drag) return;
    if (
      !this.drag.moved &&
      Math.abs(ev.clientX - this.drag.startX) +
        Math.abs(ev.clientY - this.drag.startY) >
        4
    ) {
      this.drag.moved = true;
      this.isDragging.set(true);
      onDragStart();
    }
    if (!this.drag.moved) return;
    this.view.update((v) => ({
      ...v,
      x: (this.drag?.viewX ?? v.x) + ev.clientX - (this.drag?.startX ?? 0),
      y: (this.drag?.viewY ?? v.y) + ev.clientY - (this.drag?.startY ?? 0),
    }));
  }

  public onPointerUp(): void {
    if (!this.drag) return;
    this.isDragging.set(false);
    setTimeout(() => {
      this.drag = null;
    }, 0);
  }

  public onWheel(ev: WheelEvent, rect?: DOMRect): void {
    ev.preventDefault();
    this.flightId++;
    const mx = rect ? ev.clientX - rect.left : ev.clientX;
    const my = rect ? ev.clientY - rect.top : ev.clientY;
    const factor = Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.01 : 0.0018));
    this.view.update((v) => zoomAroundPoint(v, mx, my, factor));
  }

  public onResize(): void {
    this.viewportSize.set({
      w: globalThis.innerWidth || 1280,
      h: globalThis.innerHeight || 800,
    });
  }

  public currentViewport(filtersOpen: boolean) {
    const { w, h } = this.viewportSize();
    return computeViewport(w, h, filtersOpen);
  }

  public zoomBy(factor: number, filtersOpen: boolean): void {
    const vp = this.currentViewport(filtersOpen);
    const mx = (vp.x0 + vp.x1) / 2;
    const my = (vp.y0 + vp.y1) / 2;
    this.flyTo(zoomAroundPoint(this.view(), mx, my, factor), 280);
  }

  public fitPoints(
    pts: readonly GraphPoint[],
    filtersOpen: boolean,
    ms = 700,
  ): void {
    if (!pts.length) return;
    this.flyTo(
      viewForBox(boxAround(pts, 60), this.currentViewport(filtersOpen), 1.4),
      ms,
    );
  }

  public framePoint(
    p: GraphPoint,
    halfW: number,
    halfH: number,
    maxZoom: number,
    filtersOpen: boolean,
    ms = 700,
  ): void {
    this.flyTo(
      viewForBox(
        { x0: p.x - halfW, x1: p.x + halfW, y0: p.y - halfH, y1: p.y + halfH },
        this.currentViewport(filtersOpen),
        maxZoom,
      ),
      ms,
    );
  }

  public frameBookRing(
    center: GraphPoint,
    chapterCount: number,
    filtersOpen: boolean,
    ms = 700,
  ): void {
    const { rx, ry } = chapterRingOf(chapterCount);
    this.framePoint(center, rx + 170, ry + 30, 1.2, filtersOpen, ms);
  }

  public frameChapterRing(
    chapterPos: GraphPositionedPoint,
    pages: readonly {
      page: number;
      mark: string;
      summary: boolean;
      empty: boolean;
    }[],
    filtersOpen: boolean,
    ms = 700,
  ): void {
    const { cx, cy, r } = computePageRing(chapterPos, pages);
    this.flyTo(
      viewForBox(
        boxAround(
          [
            { x: chapterPos.x, y: chapterPos.y },
            { x: cx - r, y: cy - r },
            { x: cx + r, y: cy + r },
          ],
          70,
        ),
        this.currentViewport(filtersOpen),
        2.2,
      ),
      ms,
    );
  }

  public flyTo(to: GraphCameraView, ms = 700): void {
    const id = ++this.flightId;
    const reducedMotion =
      typeof globalThis.matchMedia === 'function' &&
      globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (ms <= 0 || reducedMotion) {
      this.view.set({ ...to });
      return;
    }
    const from = { ...this.view() };
    const start = performance.now();
    const step = (now: number) => {
      if (id !== this.flightId) return;
      const t = Math.min(1, (now - start) / ms);
      this.view.set(interpolateView(from, to, t));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
