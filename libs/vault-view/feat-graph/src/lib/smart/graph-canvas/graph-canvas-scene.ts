import type {
  GraphEdgeDto,
  GraphNodeDto,
} from '@askesis/vault-view-data-access';
import {
  chapterFillOf,
  computePageRing,
  edgePathD,
  entityKindLabelOf,
  fillOfNode,
  GRAPH_MARK_FILL,
  GRAPH_MASTERY_RING,
  planGlyphOf,
  planRadiusOf,
  pluralize,
  type GraphExpressionKindKey,
  type GraphLensKey,
  type GraphPositionedPoint,
  type GraphSlideStatusKey,
} from '@askesis/vault-view-util';

export interface ActiveLineage {
  nodeIds: ReadonlySet<string>;
  edgeKeys: ReadonlySet<string>;
}

export interface RenderedEdge {
  key: string;
  aId: string;
  bId: string;
  d: string;
  spoke: boolean;
  slideProgressed: boolean;
  read: boolean;
  reading: boolean;
  lineage: boolean;
  lineageDim: boolean;
  dim: boolean;
  stroke: string | null;
}

export interface RenderedNode {
  node: GraphNodeDto;
  x: number;
  y: number;
  r: number;
  isBook: boolean;
  isCourse: boolean;
  isProject: boolean;
  isExpression: boolean;
  isPresentation: boolean;
  isSlide: boolean;
  expressionKind: GraphExpressionKindKey | null;
  expressionDraft: boolean;
  expressionGlyphInk: string;
  presentationExpanded: boolean;
  slideTotal: number;
  slideProgressed: number;
  slideReady: number;
  slideProgressedPct: number;
  slideReadyPct: number;
  slideStatus: GraphSlideStatusKey | null;
  hasPersonalNote: boolean;
  lineagePartner: boolean;
  lineageDim: boolean;
  projectExpanded: boolean;
  projectFoldedCount: number;
  isArea: boolean;
  isHub: boolean;
  planGlyph: string | null;
  habitCount: number;
  projectChildCount: number;
  selected: boolean;
  hit: boolean;
  dim: boolean;
  fill: string;
  stroke: string;
  strokeWidth: number;
  masteryRingColor: string | null;
  masteryDashed: boolean;
  bookTotal: number;
  bookComplete: number;
  bookProgress: number;
  bookRingR: number;
  bookCircumference: number;
  bookDoneArc: number;
  bookMidArc: number;
  labelText: string;
  labelX: number;
  labelY: number;
  labelAnchor: 'start' | 'middle' | 'end';
  labelQuiet: boolean;
  labelFontSize: string;
  ariaLabel: string;
  titleTooltip: string;
}

export interface RenderedPageDot {
  chapterId: string;
  page: number;
  x: number;
  y: number;
  mark: string;
  summary: boolean;
  empty: boolean;
  selected: boolean;
  fill: string;
  stroke: string;
  showLabel: boolean;
  labelX: number;
  labelY: number;
  labelAnchor: 'start' | 'middle' | 'end';
  labelFontSize: string;
  tooltip: string;
}

export interface RenderedPageRing {
  chapterId: string;
  cx: number;
  cy: number;
  r: number;
  spokeD: string;
  pages: RenderedPageDot[];
}

export interface EdgeBuildInput {
  edges: readonly GraphEdgeDto[];
  byId: ReadonlyMap<string, GraphNodeDto>;
  shown: ReadonlySet<string>;
  expanded: ReadonlySet<string>;
  expandedCourses?: ReadonlySet<string>;
  expandedProjects?: ReadonlySet<string>;
  expandedPresentations?: ReadonlySet<string>;
  projectNotesByProject?: ReadonlyMap<string, readonly GraphNodeDto[]>;
  parentProjectId?: (n: GraphNodeDto) => string | null;
  positions: ReadonlyMap<string, GraphPositionedPoint>;
  readChapters: ReadonlySet<string>;
  query: string;
  activeLineage?: ActiveLineage | null;
  isReadingEdge: (a: GraphNodeDto, b: GraphNodeDto) => boolean;
  matchesQuery: (n: GraphNodeDto) => boolean;
}

export interface NodeBuildInput {
  nodes: readonly GraphNodeDto[];
  shown: ReadonlySet<string>;
  positions: ReadonlyMap<string, GraphPositionedPoint>;
  adj: ReadonlyMap<string, ReadonlySet<string>>;
  selectedId: string | null;
  hasSelectedPage: boolean;
  query: string;
  zoom: number;
  activeLens?: GraphLensKey;
  activeLineage?: ActiveLineage | null;
  expanded: ReadonlySet<string>;
  expandedCourses?: ReadonlySet<string>;
  expandedProjects?: ReadonlySet<string>;
  expandedPresentations?: ReadonlySet<string>;
  projectNotesByProject?: ReadonlyMap<string, readonly GraphNodeDto[]>;
  parentProjectId?: (n: GraphNodeDto) => string | null;
  readersByBook: ReadonlyMap<string, readonly GraphNodeDto[]>;
  matchesQuery: (n: GraphNodeDto) => boolean;
  bookCounts: (id: string) => {
    total: number;
    complete: number;
    progress: number;
  };
  courseCounts?: (id: string) => {
    total: number;
    complete: number;
    progress: number;
  };
  presentationCounts?: (id: string) => {
    total: number;
    progressed: number;
    ready: number;
  };
}

export interface PageRingBuildInput {
  openChapters: ReadonlySet<string>;
  shown: ReadonlySet<string>;
  byId: ReadonlyMap<string, GraphNodeDto>;
  positions: ReadonlyMap<string, GraphPositionedPoint>;
  selectedPage: { chapterId: string; page: number } | null;
  zoom: number;
}

function undirectedEdgeKey(a: string, b: string): string {
  return a < b ? `${a}\0${b}` : `${b}\0${a}`;
}

function lineageRank(n: GraphNodeDto): number {
  if (n.raw) return 0;
  if (n.concept) return 1;
  if (n.slide) return 2;
  if (n.expression) return 3;
  return 1;
}

function trimmedLineagePath(
  from: GraphPositionedPoint,
  to: GraphPositionedPoint,
  targetNode: GraphNodeDto,
): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return `M${from.x},${from.y}L${to.x},${to.y}`;
  const ux = dx / dist;
  const uy = dy / dist;
  const clearance =
    targetNode.expression && targetNode.expressionKind === 'presentation'
      ? 1 / Math.hypot(ux / 25, uy / 19) + 3
      : targetNode.expression
        ? 1 / Math.hypot(ux / 14, uy / 10) + 3
        : targetNode.slide
          ? 1 / Math.hypot(ux / 9, uy / 6.5) + 3
          : targetNode.concept
            ? 12
            : targetNode.rawRole === 'index' ||
                targetNode.rawRole === 'course-index'
              ? 18
              : 11;
  if (dist <= clearance + 4) {
    return `M${from.x},${from.y}L${to.x},${to.y}`;
  }
  const ex = to.x - ux * clearance;
  const ey = to.y - uy * clearance;
  return `M${from.x},${from.y}L${ex.toFixed(2)},${ey.toFixed(2)}`;
}

export function computeActiveLineage(
  focalId: string | null,
  byId: ReadonlyMap<string, GraphNodeDto>,
  expandedBooks: ReadonlySet<string>,
  expandedCourses: ReadonlySet<string>,
  adj?: ReadonlyMap<string, ReadonlySet<string>>,
  expandedPresentations?: ReadonlySet<string>,
  slidesByPresentation?: ReadonlyMap<string, readonly GraphNodeDto[]>,
): ActiveLineage | null {
  if (!focalId) return null;
  const focal = byId.get(focalId);
  if (!focal) return null;

  const anchorId = (id: string): string => {
    const node = byId.get(id);
    if (!node) return id;
    if (node.book && !expandedBooks.has(node.book)) return node.book;
    if (node.course && !expandedCourses.has(node.course)) return node.course;
    return id;
  };

  const conceptLinkedToRaw = (cId: string, rawId: string): boolean => {
    const rawNode = byId.get(rawId);
    const anchored = anchorId(rawId);
    const anchoredNode = byId.get(anchored);
    return (
      Boolean(rawNode?.conceptsFrom?.includes(cId)) ||
      Boolean(anchoredNode?.conceptsFrom?.includes(cId)) ||
      Boolean(adj?.get(cId)?.has(rawId)) ||
      Boolean(adj?.get(cId)?.has(anchored))
    );
  };

  if (focal.slide) {
    const nodeIds = new Set<string>([focal.id]);
    const edgeKeys = new Set<string>();
    if (focal.presentation) {
      nodeIds.add(focal.presentation);
      edgeKeys.add(undirectedEdgeKey(focal.id, focal.presentation));
    }
    const concepts = focal.sourceConcepts ?? [];
    for (const cId of concepts) {
      nodeIds.add(cId);
      edgeKeys.add(undirectedEdgeKey(cId, focal.id));
    }
    const directRaw = new Set(focal.directSourceRawNotes ?? []);
    const hasDirectList = Array.isArray(focal.directSourceRawNotes);
    for (const rId of focal.sourceRawNotes ?? []) {
      const rAnchored = anchorId(rId);
      nodeIds.add(rAnchored);
      let linkedViaConcept = false;
      for (const cId of concepts) {
        if (conceptLinkedToRaw(cId, rId)) {
          edgeKeys.add(undirectedEdgeKey(rAnchored, cId));
          linkedViaConcept = true;
        }
      }
      if (directRaw.has(rId) || (!hasDirectList && !linkedViaConcept)) {
        edgeKeys.add(undirectedEdgeKey(rAnchored, focal.id));
      }
    }
    return { nodeIds, edgeKeys };
  }

  if (focal.expression) {
    const nodeIds = new Set<string>([focal.id]);
    const edgeKeys = new Set<string>();
    const presExpanded =
      focal.expressionKind === 'presentation' &&
      Boolean(expandedPresentations?.has(focal.id));
    const slides = presExpanded
      ? (slidesByPresentation?.get(focal.id) ?? [])
      : [];
    const slideConcepts = new Set<string>();
    for (const slide of slides) {
      const sConcepts = slide.sourceConcepts ?? [];
      const sRaw = slide.sourceRawNotes ?? [];
      if (!sConcepts.length && !sRaw.length) continue;
      nodeIds.add(slide.id);
      edgeKeys.add(undirectedEdgeKey(slide.id, focal.id));
      for (const cId of sConcepts) {
        slideConcepts.add(cId);
        nodeIds.add(cId);
        edgeKeys.add(undirectedEdgeKey(cId, slide.id));
      }
      const sDirectRaw = new Set(slide.directSourceRawNotes ?? []);
      const sHasDirect = Array.isArray(slide.directSourceRawNotes);
      for (const rId of sRaw) {
        const rAnchored = anchorId(rId);
        nodeIds.add(rAnchored);
        let linkedViaConcept = false;
        for (const cId of sConcepts) {
          if (conceptLinkedToRaw(cId, rId)) {
            edgeKeys.add(undirectedEdgeKey(rAnchored, cId));
            linkedViaConcept = true;
          }
        }
        if (sDirectRaw.has(rId) || (!sHasDirect && !linkedViaConcept)) {
          edgeKeys.add(undirectedEdgeKey(rAnchored, slide.id));
        }
      }
    }
    const concepts = focal.sourceConcepts ?? [];
    for (const cId of concepts) {
      nodeIds.add(cId);
      if (!presExpanded || !slideConcepts.has(cId)) {
        edgeKeys.add(undirectedEdgeKey(cId, focal.id));
      }
    }
    const directRaw = new Set(focal.directSourceRawNotes ?? []);
    const hasDirectList = Array.isArray(focal.directSourceRawNotes);
    for (const rId of focal.sourceRawNotes ?? []) {
      const rAnchored = anchorId(rId);
      nodeIds.add(rAnchored);
      let linkedViaConcept = false;
      for (const cId of concepts) {
        if (conceptLinkedToRaw(cId, rId)) {
          edgeKeys.add(undirectedEdgeKey(rAnchored, cId));
          linkedViaConcept = true;
        }
      }
      if (directRaw.has(rId) || (!hasDirectList && !linkedViaConcept)) {
        edgeKeys.add(undirectedEdgeKey(rAnchored, focal.id));
      }
    }
    return { nodeIds, edgeKeys };
  }

  if (focal.expressionsFrom?.length) {
    const nodeIds = new Set<string>([focal.id]);
    const edgeKeys = new Set<string>();
    for (const exprId of focal.expressionsFrom) {
      const expr = byId.get(exprId);
      if (!expr) continue;
      nodeIds.add(expr.id);
      if (focal.concept) {
        edgeKeys.add(undirectedEdgeKey(focal.id, expr.id));
        for (const rId of expr.sourceRawNotes ?? []) {
          if (conceptLinkedToRaw(focal.id, rId)) {
            const rAnchored = anchorId(rId);
            nodeIds.add(rAnchored);
            edgeKeys.add(undirectedEdgeKey(rAnchored, focal.id));
          }
        }
      } else if (focal.raw) {
        const directRaw = expr.directSourceRawNotes ?? [];
        const isDirect = directRaw.some(
          (rId) => rId === focal.id || anchorId(rId) === focal.id,
        );
        let bridged = false;
        for (const cId of expr.sourceConcepts ?? []) {
          if (conceptLinkedToRaw(cId, focal.id)) {
            nodeIds.add(cId);
            edgeKeys.add(undirectedEdgeKey(focal.id, cId));
            edgeKeys.add(undirectedEdgeKey(cId, expr.id));
            bridged = true;
          }
        }
        if (isDirect || !bridged) {
          edgeKeys.add(undirectedEdgeKey(focal.id, expr.id));
        }
      } else {
        edgeKeys.add(undirectedEdgeKey(focal.id, expr.id));
      }
    }
    return { nodeIds, edgeKeys };
  }

  return null;
}

export function buildRenderedEdges(input: EdgeBuildInput): {
  edges: RenderedEdge[];
  adj: Map<string, Set<string>>;
} {
  const adj = new Map<string, Set<string>>();
  const touch = (a: string, b: string) => {
    let set = adj.get(a);
    if (!set) {
      set = new Set();
      adj.set(a, set);
    }
    set.add(b);
  };
  const anchor = (n: GraphNodeDto | undefined): GraphNodeDto | undefined => {
    if (!n) return undefined;
    if (n.book && !input.expanded.has(n.book)) return input.byId.get(n.book);
    if (n.course && !(input.expandedCourses?.has(n.course) ?? false)) {
      return input.byId.get(n.course);
    }
    if (
      n.presentation &&
      !(input.expandedPresentations?.has(n.presentation) ?? false)
    ) {
      return input.byId.get(n.presentation);
    }
    const proj = input.parentProjectId?.(n) ?? null;
    if (proj && !(input.expandedProjects?.has(proj) ?? false)) {
      return input.byId.get(proj);
    }
    return n;
  };

  const drawn = new Set<string>();
  const edges: RenderedEdge[] = [];
  const q = input.query.trim();

  for (const e of input.edges) {
    let a = anchor(input.byId.get(e.source));
    let b = anchor(input.byId.get(e.target));
    if (a && b && input.isReadingEdge(a, b)) {
      if (b.book) b = input.byId.get(b.book);
      if (a.book) a = input.byId.get(a.book);
    }
    if (!a || !b || a === b || !input.shown.has(a.id) || !input.shown.has(b.id))
      continue;

    const pa = input.positions.get(a.id);
    const pb = input.positions.get(b.id);
    if (!pa || !pb) continue;

    const key = a.id < b.id ? `${a.id}\0${b.id}` : `${b.id}\0${a.id}`;
    if (drawn.has(key)) continue;
    drawn.add(key);
    touch(a.id, b.id);
    touch(b.id, a.id);

    const spoke =
      a.book === b.id ||
      b.book === a.id ||
      a.course === b.id ||
      b.course === a.id ||
      a.presentation === b.id ||
      b.presentation === a.id ||
      input.parentProjectId?.(a) === b.id ||
      input.parentProjectId?.(b) === a.id;
    const slideNode = spoke ? (a.slide ? a : b.slide ? b : null) : null;
    const slideProgressed = Boolean(
      slideNode &&
      (slideNode.slideStatus === 'prompted' ||
        slideNode.slideStatus === 'ready'),
    );
    const reading = !spoke && input.isReadingEdge(a, b);
    const lineage = Boolean(input.activeLineage?.edgeKeys.has(key));
    const lineageDim = Boolean(input.activeLineage && !lineage);
    const dim = Boolean(q) && !(input.matchesQuery(a) || input.matchesQuery(b));
    const chapter = spoke ? (a.book ? a : b) : null;
    const read = Boolean(chapter && input.readChapters.has(chapter.id));
    const progressColor =
      read && chapter?.distill && chapter.distill.state !== 'untouched'
        ? chapterFillOf(chapter)
        : null;

    if (progressColor) {
      const len = Math.hypot(pb.x - pa.x, pb.y - pa.y) || 1;
      const nx = ((pa.y - pb.y) / len) * 1.6;
      const ny = ((pb.x - pa.x) / len) * 1.6;
      edges.push(
        {
          key: `${key}:1`,
          aId: a.id,
          bId: b.id,
          d: `M${pa.x + nx},${pa.y + ny}L${pb.x + nx},${pb.y + ny}`,
          spoke: true,
          slideProgressed: false,
          read: true,
          reading: false,
          lineage: false,
          lineageDim,
          dim,
          stroke: null,
        },
        {
          key: `${key}:2`,
          aId: a.id,
          bId: b.id,
          d: `M${pa.x - nx},${pa.y - ny}L${pb.x - nx},${pb.y - ny}`,
          spoke: true,
          slideProgressed: false,
          read: true,
          reading: false,
          lineage: false,
          lineageDim,
          dim,
          stroke: progressColor,
        },
      );
      continue;
    }

    let d: string;
    if (lineage) {
      const forward = lineageRank(a) <= lineageRank(b);
      const pFrom = forward ? pa : pb;
      const pTo = forward ? pb : pa;
      const targetNode = forward ? b : a;
      d = trimmedLineagePath(pFrom, pTo, targetNode);
    } else {
      d = edgePathD(pa, pb, !spoke && !reading, a.id, b.id);
    }

    edges.push({
      key,
      aId: a.id,
      bId: b.id,
      d,
      spoke,
      slideProgressed,
      read,
      reading,
      lineage,
      lineageDim,
      dim,
      stroke: null,
    });
  }

  for (const [projectId, children] of input.projectNotesByProject ?? []) {
    if (
      !(input.expandedProjects?.has(projectId) ?? false) ||
      !input.shown.has(projectId)
    ) {
      continue;
    }
    const projNode = input.byId.get(projectId);
    const pa = input.positions.get(projectId);
    if (!projNode || !pa) continue;
    for (const child of children) {
      if (!input.shown.has(child.id)) continue;
      const pb = input.positions.get(child.id);
      if (!pb) continue;
      const key =
        projectId < child.id
          ? `${projectId}\0${child.id}`
          : `${child.id}\0${projectId}`;
      if (drawn.has(key)) continue;
      drawn.add(key);
      touch(projectId, child.id);
      touch(child.id, projectId);
      const dim =
        Boolean(q) &&
        !(input.matchesQuery(projNode) || input.matchesQuery(child));
      edges.push({
        key,
        aId: projectId,
        bId: child.id,
        d: edgePathD(pa, pb, false, projectId, child.id),
        spoke: true,
        slideProgressed: false,
        read: false,
        reading: false,
        lineage: false,
        lineageDim: Boolean(input.activeLineage),
        dim,
        stroke: null,
      });
    }
  }

  return { edges, adj };
}

export function buildRenderedNodes(input: NodeBuildInput): RenderedNode[] {
  const readersSet = new Set<string>();
  for (const list of input.readersByBook.values()) {
    for (const r of list) readersSet.add(r.id);
  }
  const projectChildren = new Map<string, number>();
  for (const n of input.nodes) {
    if (
      n.bucket === 'projects' &&
      n.container &&
      !n.project &&
      !n.expression &&
      !n.slide
    ) {
      projectChildren.set(
        n.container,
        (projectChildren.get(n.container) ?? 0) + 1,
      );
    }
  }
  const crowded = input.shown.size > 60;
  const q = input.query.trim();
  const k = input.zoom;
  const result: RenderedNode[] = [];

  for (const n of input.nodes) {
    if (!input.shown.has(n.id)) continue;
    const p = input.positions.get(n.id);
    if (!p) continue;
    const degree = input.adj.get(n.id)?.size ?? 0;
    const isBook = n.rawRole === 'index';
    const isCourse = n.rawRole === 'course-index';
    const isProject = n.project && n.bucket === 'projects';
    const isExpression = Boolean(n.expression);
    const expressionKind = n.expressionKind ?? null;
    const isPresentation = isExpression && expressionKind === 'presentation';
    const isSlide = Boolean(n.slide);
    const expressionDraft = isExpression && n.expressionStatus === 'draft';
    const expressionGlyphInk = expressionDraft
      ? 'var(--expression)'
      : 'var(--expression-ink)';
    const presentationExpanded =
      isPresentation && (input.expandedPresentations?.has(n.id) ?? false);
    const presCounts = isPresentation
      ? (input.presentationCounts?.(n.id) ?? {
          total: n.slideCount ?? 0,
          progressed: n.slidesPrompted ?? 0,
          ready: n.slidesReady ?? 0,
        })
      : { total: 0, progressed: 0, ready: 0 };
    const slideTotal = presCounts.total;
    const slideProgressed = presCounts.progressed;
    const slideReady = presCounts.ready;
    const slideProgressedPct =
      slideTotal > 0 ? Math.round((slideProgressed / slideTotal) * 100) : 0;
    const slideReadyPct =
      slideTotal > 0 ? Math.round((slideReady / slideTotal) * 100) : 0;
    const slideStatus = isSlide ? (n.slideStatus ?? 'idea') : null;
    const hasPersonalNote = isSlide ? Boolean(n.hasPersonalNote) : false;
    const isArea =
      n.bucket === 'areas' &&
      !n.raw &&
      !n.concept &&
      !n.plan &&
      !n.workstream &&
      !n.expression &&
      !n.slide;
    const isHub = isBook || isCourse || isProject || isArea || isPresentation;
    const habitCount = n.habitCount ?? 0;
    const projectChildCount =
      isProject && n.container ? (projectChildren.get(n.container) ?? 0) : 0;
    const projectFoldedCount = isProject
      ? (input.projectNotesByProject?.get(n.id)?.length ?? 0)
      : 0;
    const projectExpanded =
      isProject && (input.expandedProjects?.has(n.id) ?? false);
    const parentProject = input.parentProjectId?.(n) ?? null;
    const planGlyph = n.plan ? planGlyphOf(n.planLevel) : null;
    const r =
      isBook || isCourse || isPresentation
        ? 15
        : isProject
          ? 14
          : isArea
            ? 13
            : isExpression
              ? 12
              : isSlide
                ? 7
                : n.plan
                  ? planRadiusOf(n.planLevel)
                  : n.workstream && n.bucket === 'projects'
                    ? habitCount > 0
                      ? 9
                      : 8
                    : n.concept
                      ? 7
                      : n.book || n.course || parentProject
                        ? 6.5
                        : 5 + Math.min(7, degree) * 0.85;
    const selected = input.selectedId === n.id && !input.hasSelectedPage;
    const lineagePartner = Boolean(
      input.activeLineage && input.activeLineage.nodeIds.has(n.id) && !selected,
    );
    const lineageDim = Boolean(
      input.activeLineage && !input.activeLineage.nodeIds.has(n.id),
    );
    const matched = input.matchesQuery(n);
    const hit = Boolean(q) && matched;
    const fill = fillOfNode(n);
    const stroke = selected
      ? 'var(--text)'
      : hit
        ? 'var(--accent)'
        : 'var(--halo)';
    const strokeWidth = selected || hit ? 2.5 : 2;
    const masteryRingColor =
      !n.raw && !n.expression && !n.slide && GRAPH_MASTERY_RING[n.mastery]
        ? (GRAPH_MASTERY_RING[n.mastery] ?? null)
        : null;

    let bookTotal = 0;
    let bookComplete = 0;
    let bookProgress = 0;
    let bookRingR = 0;
    let bookCircumference = 0;
    let bookDoneArc = 0;
    let bookMidArc = 0;
    if (isBook || isCourse) {
      const counts = isBook
        ? input.bookCounts(n.id)
        : (input.courseCounts?.(n.id) ?? {
            total: n.lessonCount ?? 0,
            complete: n.lessonsComplete ?? 0,
            progress: 0,
          });
      bookTotal = counts.total;
      bookComplete = counts.complete;
      bookProgress = counts.progress;
      bookRingR = r + 8;
      bookCircumference = 2 * Math.PI * bookRingR;
      if (bookTotal > 0) {
        bookDoneArc = (bookComplete / bookTotal) * bookCircumference;
        bookMidArc = (bookProgress / bookTotal) * bookCircumference;
      }
    }

    const labelled =
      isHub ||
      isExpression ||
      lineagePartner ||
      input.activeLens === 'expression' ||
      selected ||
      hit ||
      k > 1.3 ||
      (!crowded &&
        (!n.book || input.expanded.has(n.book)) &&
        (!n.course || (input.expandedCourses?.has(n.course) ?? false)) &&
        (!n.presentation ||
          (input.expandedPresentations?.has(n.presentation) ?? false)) &&
        (!parentProject ||
          (input.expandedProjects?.has(parentProject) ?? false)));
    const reader =
      !n.book && !n.course && !n.presentation && readersSet.has(n.id);
    const hasAngle =
      p.angle !== undefined &&
      (Boolean(n.book) ||
        Boolean(n.course) ||
        Boolean(n.presentation) ||
        Boolean(parentProject) ||
        n.concept);
    const cos = hasAngle ? Math.cos(p.angle ?? 0) : reader ? -1 : 1;
    const sin = hasAngle ? Math.sin(p.angle ?? 0) : 0;
    const steep = hasAngle && Math.abs(cos) < 0.35;
    const off = isBook || isCourse ? r + 16 : isSlide ? r + 8 : r + 7;
    const centred = isHub || isExpression || (steep && Math.abs(cos) < 0.06);
    const labelX = centred ? 0 : cos < 0 ? -off : off;
    const labelY = isPresentation
      ? r + 26
      : isBook || isCourse
        ? r + 32
        : isHub
          ? r + 18
          : isExpression
            ? r + 16
            : steep
              ? sin < 0
                ? -(r + 7)
                : r + 16
              : 4;
    const labelAnchor: 'start' | 'middle' | 'end' = centred
      ? 'middle'
      : cos < 0
        ? 'end'
        : 'start';
    const baseFont =
      isBook || isCourse || isPresentation
        ? 13.5
        : isHub || isExpression
          ? 13
          : 12;
    const labelFontSize = `${((baseFont * Math.min(1.25, Math.max(1, k))) / k).toFixed(2)}px`;
    const labelText =
      isPresentation && slideTotal > 0
        ? `${n.label}  ·  ${slideProgressed}/${slideTotal}`
        : isBook && n.chapterCount
          ? `${n.label}  ·  ${n.chaptersComplete ?? 0}/${n.chapterCount}`
          : isCourse && n.lessonCount
            ? `${n.label}  ·  ${n.lessonsComplete ?? 0}/${n.lessonCount}`
            : isProject && projectChildCount > 0
              ? `${n.label}  ·  ${projectChildCount}`
              : n.label;
    const kindBadge = entityKindLabelOf(n);
    const habitSuffix =
      habitCount > 0
        ? ` · ↻ ${habitCount} ${habitCount === 1 ? 'habit' : 'habits'}`
        : '';
    const expressionStatus = n.expressionStatus ?? 'published';
    const personalNoteBadge = hasPersonalNote
      ? 'Personal note ✓'
      : 'Needs personal note';
    const hint = isPresentation
      ? `${slideProgressed}/${slideTotal} slides prompted · ${pluralize(n.sourceConcepts?.length ?? 0, 'concept')}`
      : isSlide
        ? `${n.slidePhase ? `Phase: ${n.slidePhase} · ` : ''}Personal note: ${hasPersonalNote ? '✓' : 'Missing'}`
        : isExpression
          ? `${pluralize(n.sourceConcepts?.length ?? 0, 'concept')} · ${pluralize(n.sourceRawNotes?.length ?? 0, 'raw source')}`
          : isBook
            ? 'Click to open or close the book'
            : isCourse
              ? 'Click to open or close the course'
              : isProject && projectFoldedCount > 0
                ? `Click to expand or collapse ${projectFoldedCount} ${projectFoldedCount === 1 ? 'note' : 'notes'}`
                : n.distill
                  ? 'Click to show or hide its pages'
                  : '';
    const header = isSlide
      ? `Slide ${n.slideOrder ?? '?'} (${slideStatus ?? 'idea'}) · ${n.title}`
      : isExpression
        ? `${kindBadge} (${expressionStatus}) · ${n.title}`
        : `${kindBadge} · ${n.title}${habitSuffix}`;
    const ariaLabel = isPresentation
      ? `${n.title}, Presentation, ${expressionStatus}, ${slideProgressed} of ${slideTotal} slides`
      : isSlide
        ? `Slide ${n.slideOrder ?? ''}, ${n.title}, ${slideStatus ?? 'idea'}, ${personalNoteBadge}`
        : isExpression
          ? `${n.title}, ${kindBadge}, ${expressionStatus}`
          : n.title;

    result.push({
      node: n,
      x: p.x,
      y: p.y,
      r,
      isBook,
      isCourse,
      isProject,
      isExpression,
      isPresentation,
      isSlide,
      expressionKind,
      expressionDraft,
      expressionGlyphInk,
      presentationExpanded,
      slideTotal,
      slideProgressed,
      slideReady,
      slideProgressedPct,
      slideReadyPct,
      slideStatus,
      hasPersonalNote,
      lineagePartner,
      lineageDim,
      projectExpanded,
      projectFoldedCount,
      isArea,
      isHub,
      planGlyph,
      habitCount,
      projectChildCount,
      selected,
      hit,
      dim: !matched,
      fill,
      stroke,
      strokeWidth,
      masteryRingColor,
      masteryDashed: n.mastery === 'attempted',
      bookTotal,
      bookComplete,
      bookProgress,
      bookRingR,
      bookCircumference,
      bookDoneArc,
      bookMidArc,
      labelText,
      labelX,
      labelY,
      labelAnchor,
      labelQuiet: !labelled,
      labelFontSize,
      ariaLabel,
      titleTooltip: hint ? `${header}\n${hint}` : header,
    });
  }

  return result;
}

export function buildRenderedPageRings(
  input: PageRingBuildInput,
): RenderedPageRing[] {
  const rings: RenderedPageRing[] = [];
  const k = input.zoom;

  for (const id of input.openChapters) {
    if (!input.shown.has(id)) continue;
    const chapter = input.byId.get(id);
    const chapterPos = input.positions.get(id);
    if (!chapter?.distill || !chapterPos) continue;
    const layout = computePageRing(chapterPos, chapter.distill.pages);
    const d =
      Math.hypot(chapterPos.x - layout.cx, chapterPos.y - layout.cy) || 1;
    const spokeEndX = layout.cx + ((chapterPos.x - layout.cx) * layout.r) / d;
    const spokeEndY = layout.cy + ((chapterPos.y - layout.cy) * layout.r) / d;
    const pages: RenderedPageDot[] = layout.pages.map((p) => {
      const selected =
        input.selectedPage?.chapterId === id &&
        input.selectedPage.page === p.page;
      const out = Math.atan2(p.y - layout.cy, p.x - layout.cx);
      const cosOut = Math.cos(out);
      const markLabel = p.empty
        ? 'no text'
        : p.mark === 'bold'
          ? 'Bolded'
          : p.mark === 'highlight'
            ? 'Highlighted'
            : 'Not marked';
      return {
        chapterId: id,
        page: p.page,
        x: p.x,
        y: p.y,
        mark: p.mark,
        summary: p.summary,
        empty: p.empty,
        selected,
        fill: p.empty
          ? 'none'
          : (GRAPH_MARK_FILL[p.mark] ?? 'var(--untouched)'),
        stroke: selected
          ? 'var(--text)'
          : p.empty
            ? 'var(--faint)'
            : 'var(--halo)',
        showLabel: k > 1.6 || layout.pages.length <= 14 || selected,
        labelX: cosOut * 12,
        labelY: Math.sin(out) * 12 + 3.5,
        labelAnchor: cosOut < -0.3 ? 'end' : cosOut > 0.3 ? 'start' : 'middle',
        labelFontSize: `${(10.5 / k).toFixed(2)}px`,
        tooltip: `Page ${p.page} · ${markLabel}${p.summary ? ' · summary' : ''}`,
      };
    });

    rings.push({
      chapterId: id,
      cx: layout.cx,
      cy: layout.cy,
      r: layout.r,
      spokeD: `M${chapterPos.x},${chapterPos.y}L${spokeEndX},${spokeEndY}`,
      pages,
    });
  }

  return rings;
}
