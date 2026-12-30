import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  type ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { GraphStore, type GraphNodeDto } from '@askesis/vault-view-data-access';
import { ButtonAtomComponent } from '@askesis/vault-view-ui';
import {
  computeForceLayout,
  diamondPath,
  GRAPH_EXPRESSION_KINDS,
  hexagonPath,
  placeBookChaptersAndReaders,
  type BookConceptLayoutMode,
  type GraphExpressionKindKey,
  type GraphLensKey,
  type GraphPoint,
  type GraphPositionedPoint,
} from '@askesis/vault-view-util';
import {
  GraphCanvasControlsCompositeComponent,
  type ExpressionChannelChip,
} from '../../composite/graph-canvas-controls/graph-canvas-controls.component.js';
import { GraphCameraController } from './graph-camera.controller.js';
import {
  buildRenderedEdges,
  buildRenderedNodes,
  buildRenderedPageRings,
  computeActiveLineage,
  type RenderedEdge,
} from './graph-canvas-scene.js';

@Component({
  selector: 'vault-graph-canvas-smart',
  imports: [ButtonAtomComponent, GraphCanvasControlsCompositeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:pointermove)': 'onPointerMove($event)',
    '(window:pointerup)': 'onPointerUp()',
    '(window:resize)': 'onResize()',
  },
  templateUrl: './graph-canvas.component.html',
  styleUrl: './graph-canvas.component.css',
})
export class GraphCanvasSmartComponent {
  public readonly store = inject(GraphStore);
  public readonly camera = new GraphCameraController();
  public readonly hoveredId = signal<string | null>(null);

  private readonly svgRef = viewChild<ElementRef<SVGSVGElement>>('svgEl');
  private readonly homePositions = signal<ReadonlyMap<string, GraphPoint>>(
    new Map(),
  );
  private hasInitialFit = false;

  private readonly layoutNodes = computed(() =>
    this.store.nodes().map((n) => ({
      ...n,
      parentProjectId: this.store.parentProjectId(n),
    })),
  );

  public readonly positions = computed<
    ReadonlyMap<string, GraphPositionedPoint>
  >(() =>
    placeBookChaptersAndReaders(
      this.layoutNodes(),
      this.homePositions(),
      this.store.chaptersByBook(),
      this.store.readersByBook(),
      this.store.expandedBooks(),
      this.store.conceptsByBook(),
      this.store.conceptLayout(),
      {
        lessonsByCourse: this.store.lessonsByCourse(),
        expandedCourses: this.store.expandedCourses(),
        conceptsByCourse: this.store.conceptsByCourse(),
        projectNotesByProject: this.store.projectNotesByProject(),
        expandedProjects: this.store.expandedProjects(),
        slidesByPresentation: this.store.slidesByPresentation(),
        expandedPresentations: this.store.expandedPresentations(),
      },
    ),
  );

  public readonly activeLineage = computed(() =>
    computeActiveLineage(
      this.store.selectedId() ?? this.hoveredId(),
      this.store.byId(),
      this.store.expandedBooks(),
      this.store.expandedCourses(),
      this.store.adjacency(),
      this.store.expandedPresentations(),
      this.store.slidesByPresentation(),
    ),
  );

  private readonly edgeGraph = computed(() =>
    buildRenderedEdges({
      edges: this.store.graph()?.edges ?? [],
      byId: this.store.byId(),
      shown: this.store.canvasVisibleIds(),
      expanded: this.store.expandedBooks(),
      expandedCourses: this.store.expandedCourses(),
      expandedProjects: this.store.expandedProjects(),
      expandedPresentations: this.store.expandedPresentations(),
      projectNotesByProject: this.store.projectNotesByProject(),
      parentProjectId: (n) => this.store.parentProjectId(n),
      positions: this.positions(),
      readChapters: this.store.readChapters(),
      query: this.store.query(),
      activeLineage: this.activeLineage(),
      isReadingEdge: (a, b) => this.store.isReadingEdge(a, b),
      matchesQuery: (n) => this.store.matchesQuery(n),
    }),
  );

  public readonly renderedEdges = computed(() => this.edgeGraph().edges);

  public readonly renderedNodes = computed(() =>
    buildRenderedNodes({
      nodes: this.store.nodes(),
      shown: this.store.canvasVisibleIds(),
      positions: this.positions(),
      adj: this.edgeGraph().adj,
      selectedId: this.store.selectedId(),
      hasSelectedPage: Boolean(this.store.selectedPage()),
      query: this.store.query(),
      zoom: this.camera.view().k,
      activeLens: this.store.activeLens(),
      activeLineage: this.activeLineage(),
      expanded: this.store.expandedBooks(),
      expandedCourses: this.store.expandedCourses(),
      expandedProjects: this.store.expandedProjects(),
      expandedPresentations: this.store.expandedPresentations(),
      projectNotesByProject: this.store.projectNotesByProject(),
      parentProjectId: (n) => this.store.parentProjectId(n),
      readersByBook: this.store.readersByBook(),
      matchesQuery: (n) => this.store.matchesQuery(n),
      bookCounts: (id) => this.store.bookCounts(id),
      courseCounts: (id) => this.store.courseCounts(id),
      presentationCounts: (id) => this.store.presentationCounts(id),
    }),
  );

  public readonly renderedPageRings = computed(() =>
    buildRenderedPageRings({
      openChapters: this.store.openChapters(),
      shown: this.store.canvasVisibleIds(),
      byId: this.store.byId(),
      positions: this.positions(),
      selectedPage: this.store.selectedPage(),
      zoom: this.camera.view().k,
    }),
  );

  public readonly isZeroExpressions = computed(
    () =>
      Boolean(this.store.graph()) &&
      this.store.activeLens() === 'expression' &&
      this.store.expressions().length === 0,
  );

  public readonly isEmptyFiltered = computed(
    () =>
      Boolean(this.store.graph()) &&
      this.store.nodes().length > 0 &&
      !this.isZeroExpressions() &&
      this.store.canvasVisibleIds().size === 0,
  );

  public readonly expressionKindCounts = computed<
    readonly ExpressionChannelChip[]
  >(() =>
    GRAPH_EXPRESSION_KINDS.map(([key, label]) => ({
      key,
      label: key === 'presentation' ? 'Slides' : label,
      count: this.store.expressions().filter((n) => n.expressionKind === key)
        .length,
    })).filter((item) => item.count > 0),
  );

  public readonly statusText = computed(() => {
    const shown = this.store.canvasVisibleIds().size;
    const total = this.store.nodes().length;
    const focal = this.store.selectedNode();
    if (!focal) return `${shown} of ${total} notes`;
    if (focal.expression || focal.slide) {
      return `${shown} of ${total} notes · lineage of ${focal.title} · Esc shows all`;
    }
    return `${shown} of ${total} notes · linked to ${focal.title} · Esc shows all`;
  });

  constructor() {
    effect(() => {
      const graph = this.store.graph();
      if (!graph) return;
      const { w, h } = this.camera.viewportSize();
      const prev = untracked(() => this.homePositions());
      const next = computeForceLayout(
        untracked(() => this.layoutNodes()),
        graph.edges,
        w,
        h,
        prev.size > 0 ? prev : undefined,
      );
      this.homePositions.set(next);
      if (!this.hasInitialFit) {
        this.hasInitialFit = true;
        queueMicrotask(() => this.fitAll(0));
      }
    });
  }

  public diamond(k: number): string {
    return diamondPath(k);
  }

  public hexagon(k: number): string {
    return hexagonPath(k);
  }

  public finishedCheckPath(r: number): string {
    return `M${(-r * 0.42).toFixed(2)},${(r * 0.04).toFixed(2)}L${(-r * 0.1).toFixed(2)},${(r * 0.36).toFixed(2)}L${(r * 0.45).toFixed(2)},${(-r * 0.32).toFixed(2)}`;
  }

  public isNodeLit(id: string): boolean {
    const hovered = this.hoveredId();
    return Boolean(
      hovered &&
      (hovered === id || (this.edgeGraph().adj.get(hovered)?.has(id) ?? false)),
    );
  }

  public isEdgeLit(edge: RenderedEdge): boolean {
    const hovered = this.hoveredId();
    return Boolean(hovered && (edge.aId === hovered || edge.bId === hovered));
  }

  public fitAll(ms = 700): void {
    const pos = this.positions();
    const pts: GraphPoint[] = [];
    for (const id of this.store.canvasVisibleIds()) {
      const p = pos.get(id);
      if (p) pts.push(p);
    }
    this.camera.fitPoints(pts, this.store.filtersOpen(), ms);
  }

  public zoomIn(): void {
    this.camera.zoomBy(1.35, this.store.filtersOpen());
  }

  public zoomOut(): void {
    this.camera.zoomBy(1 / 1.35, this.store.filtersOpen());
  }

  public onConceptLayoutChange(mode: BookConceptLayoutMode): void {
    this.store.setConceptLayout(mode);
    const sel = this.store.selectedNode();
    if (sel?.rawRole === 'index' && this.store.expandedBooks().has(sel.id)) {
      this.frameBook(sel.id, 420);
    } else if (
      sel?.rawRole === 'course-index' &&
      this.store.expandedCourses().has(sel.id)
    ) {
      this.frameCourse(sel.id, 420);
    }
  }

  public onLensChange(lens: GraphLensKey): void {
    this.store.setLens(lens);
    queueMicrotask(() => this.fitAll(420));
  }

  public onResetFilters(): void {
    this.store.resetFilters();
    queueMicrotask(() => this.fitAll(420));
  }

  public onToggleExpressionKind(kind: GraphExpressionKindKey): void {
    this.store.toggleExpressionKind(kind);
  }

  public onClearExpressionKinds(): void {
    this.store.clearExpressionKinds();
  }

  public frameNode(nodeId: string, ms = 700): void {
    const node = this.store.byId().get(nodeId);
    if (!node) return;
    this.store.expandContainerForNode(node);
    const p = this.positions().get(nodeId);
    if (!p) return;
    if (node.rawRole === 'index') {
      this.frameBook(nodeId, ms);
      return;
    }
    if (node.rawRole === 'course-index') {
      this.frameCourse(nodeId, ms);
      return;
    }
    if (node.project && this.store.expandedProjects().has(nodeId)) {
      this.frameProject(nodeId, ms);
      return;
    }
    if (
      node.expression &&
      node.expressionKind === 'presentation' &&
      this.store.expandedPresentations().has(nodeId)
    ) {
      this.framePresentation(nodeId, ms);
      return;
    }
    this.camera.framePoint(p, 180, 140, 1.6, this.store.filtersOpen(), ms);
  }

  public onNodeClick(ev: Event, node: GraphNodeDto): void {
    ev.stopPropagation();
    if (!this.camera.didDragMove()) this.activateNode(node);
  }

  public onNodeKeydown(ev: Event, node: GraphNodeDto): void {
    ev.preventDefault();
    ev.stopPropagation();
    this.activateNode(node);
  }

  public onPageClick(ev: Event, chapterId: string, page: number): void {
    ev.stopPropagation();
    if (!this.camera.didDragMove()) this.store.selectPage(chapterId, page);
  }

  public onNodeHover(id: string | null): void {
    if (!this.camera.didDragMove()) this.hoveredId.set(id);
  }

  public onBackgroundClick(): void {
    if (!this.camera.didDragMove()) this.store.select(null);
  }

  public onPointerDown(ev: PointerEvent): void {
    this.camera.onPointerDown(ev);
  }

  public onPointerMove(ev: PointerEvent): void {
    this.camera.onPointerMove(ev, () => this.hoveredId.set(null));
  }

  public onPointerUp(): void {
    this.camera.onPointerUp();
  }

  public onWheel(ev: WheelEvent): void {
    this.camera.onWheel(
      ev,
      this.svgRef()?.nativeElement.getBoundingClientRect(),
    );
  }

  public onResize(): void {
    this.camera.onResize();
  }

  private activateNode(node: GraphNodeDto): void {
    if (node.rawRole === 'index') {
      const expanded = this.store.toggleBook(node.id);
      this.store.select(node.id);
      const b = this.positions().get(node.id);
      if (!b) return;
      if (expanded) {
        this.frameBook(node.id);
      } else {
        this.camera.framePoint(b, 260, 200, 1.2, this.store.filtersOpen());
      }
      return;
    }
    if (node.rawRole === 'course-index') {
      const expanded = this.store.toggleCourse(node.id);
      this.store.select(node.id);
      const c = this.positions().get(node.id);
      if (!c) return;
      if (expanded) {
        this.frameCourse(node.id);
      } else {
        this.camera.framePoint(c, 260, 200, 1.2, this.store.filtersOpen());
      }
      return;
    }
    if (
      node.project &&
      (this.store.projectNotesByProject().get(node.id)?.length ?? 0) > 0
    ) {
      const expanded = this.store.toggleProject(node.id);
      this.store.select(node.id);
      const pr = this.positions().get(node.id);
      if (!pr) return;
      if (expanded) {
        this.frameProject(node.id);
      } else {
        this.camera.framePoint(pr, 240, 180, 1.3, this.store.filtersOpen());
      }
      return;
    }
    if (
      node.expression &&
      node.expressionKind === 'presentation' &&
      (this.store.slidesByPresentation().get(node.id)?.length ?? 0) > 0
    ) {
      const expanded = this.store.togglePresentation(node.id);
      this.store.select(node.id);
      const pr = this.positions().get(node.id);
      if (!pr) return;
      if (expanded) {
        this.framePresentation(node.id);
      } else {
        this.camera.framePoint(pr, 260, 200, 1.2, this.store.filtersOpen());
      }
      return;
    }
    if (node.distill) {
      const opened = this.store.toggleChapterPages(node.id);
      this.store.select(node.id);
      const p = this.positions().get(node.id);
      if (opened && p) {
        this.camera.frameChapterRing(
          p,
          node.distill.pages,
          this.store.filtersOpen(),
        );
      }
      return;
    }
    this.store.select(node.id);
  }

  private frameBook(bookId: string, ms = 700): void {
    const pos = this.positions();
    const b = pos.get(bookId);
    if (!b) return;
    const pts: GraphPoint[] = [b];
    for (const c of this.store.chaptersByBook().get(bookId) ?? []) {
      const p = pos.get(c.id);
      if (p) pts.push(p);
    }
    for (const r of this.store.readersByBook().get(bookId) ?? []) {
      const p = pos.get(r.id);
      if (p) pts.push(p);
    }
    for (const concept of this.store.conceptsByBook().get(bookId) ?? []) {
      const p = pos.get(concept.id);
      if (p) pts.push(p);
    }
    if (pts.length > 1) {
      this.camera.fitPoints(pts, this.store.filtersOpen(), ms);
      return;
    }
    const chapters = this.store.chaptersByBook().get(bookId) ?? [];
    this.camera.frameBookRing(b, chapters.length, this.store.filtersOpen(), ms);
  }

  private frameCourse(courseId: string, ms = 700): void {
    const pos = this.positions();
    const c = pos.get(courseId);
    if (!c) return;
    const pts: GraphPoint[] = [c];
    for (const l of this.store.lessonsByCourse().get(courseId) ?? []) {
      const p = pos.get(l.id);
      if (p) pts.push(p);
    }
    for (const concept of this.store.conceptsByCourse().get(courseId) ?? []) {
      const p = pos.get(concept.id);
      if (p) pts.push(p);
    }
    if (pts.length > 1) {
      this.camera.fitPoints(pts, this.store.filtersOpen(), ms);
      return;
    }
    const lessons = this.store.lessonsByCourse().get(courseId) ?? [];
    this.camera.frameBookRing(c, lessons.length, this.store.filtersOpen(), ms);
  }

  private frameProject(projectId: string, ms = 700): void {
    const pos = this.positions();
    const pr = pos.get(projectId);
    if (!pr) return;
    const pts: GraphPoint[] = [pr];
    for (const ch of this.store.projectNotesByProject().get(projectId) ?? []) {
      const p = pos.get(ch.id);
      if (p) pts.push(p);
    }
    for (const ws of this.store.workstreamsByProject().get(projectId) ?? []) {
      const p = pos.get(ws.id);
      if (p) pts.push(p);
    }
    if (pts.length > 1) {
      this.camera.fitPoints(pts, this.store.filtersOpen(), ms);
      return;
    }
    this.camera.framePoint(pr, 220, 180, 1.3, this.store.filtersOpen(), ms);
  }

  private framePresentation(presId: string, ms = 700): void {
    const pos = this.positions();
    const pr = pos.get(presId);
    if (!pr) return;
    const pts: GraphPoint[] = [pr];
    for (const slide of this.store.slidesByPresentation().get(presId) ?? []) {
      const p = pos.get(slide.id);
      if (p) pts.push(p);
    }
    if (pts.length > 1) {
      this.camera.fitPoints(pts, this.store.filtersOpen(), ms);
      return;
    }
    const slides = this.store.slidesByPresentation().get(presId) ?? [];
    this.camera.frameBookRing(pr, slides.length, this.store.filtersOpen(), ms);
  }
}
