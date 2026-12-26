import type {
  GraphEdgeDto,
  GraphNodeDto,
} from '@ai-coach/vault-view-data-access';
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
  type GraphPositionedPoint,
} from '@ai-coach/vault-view-util';

export interface RenderedEdge {
  key: string;
  aId: string;
  bId: string;
  d: string;
  spoke: boolean;
  read: boolean;
  reading: boolean;
  dim: boolean;
  stroke: string | null;
}

export interface RenderedNode {
  node: GraphNodeDto;
  x: number;
  y: number;
  r: number;
  isBook: boolean;
  isProject: boolean;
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
  positions: ReadonlyMap<string, GraphPositionedPoint>;
  readChapters: ReadonlySet<string>;
  query: string;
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
  expanded: ReadonlySet<string>;
  readersByBook: ReadonlyMap<string, readonly GraphNodeDto[]>;
  matchesQuery: (n: GraphNodeDto) => boolean;
  bookCounts: (id: string) => {
    total: number;
    complete: number;
    progress: number;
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
  const anchor = (n: GraphNodeDto | undefined): GraphNodeDto | undefined =>
    n?.book && !input.expanded.has(n.book) ? input.byId.get(n.book) : n;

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

    const spoke = a.book === b.id || b.book === a.id;
    const reading = !spoke && input.isReadingEdge(a, b);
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
          read: true,
          reading: false,
          dim,
          stroke: null,
        },
        {
          key: `${key}:2`,
          aId: a.id,
          bId: b.id,
          d: `M${pa.x - nx},${pa.y - ny}L${pb.x - nx},${pb.y - ny}`,
          spoke: true,
          read: true,
          reading: false,
          dim,
          stroke: progressColor,
        },
      );
      continue;
    }

    edges.push({
      key,
      aId: a.id,
      bId: b.id,
      d: edgePathD(pa, pb, !spoke && !reading, a.id, b.id),
      spoke,
      read,
      reading,
      dim,
      stroke: null,
    });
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
    if (n.bucket === 'projects' && n.container && !n.project) {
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
    const isProject = n.project && n.bucket === 'projects';
    const isArea =
      n.bucket === 'areas' && !n.raw && !n.concept && !n.plan && !n.workstream;
    const isHub = isBook || isProject || isArea;
    const habitCount = n.habitCount ?? 0;
    const projectChildCount =
      isProject && n.container ? (projectChildren.get(n.container) ?? 0) : 0;
    const planGlyph = n.plan ? planGlyphOf(n.planLevel) : null;
    const r = isBook
      ? 15
      : isProject
        ? 14
        : isArea
          ? 13
          : n.plan
            ? planRadiusOf(n.planLevel)
            : n.workstream && n.bucket === 'projects'
              ? habitCount > 0
                ? 9
                : 8
              : n.concept
                ? 7
                : n.book
                  ? 6.5
                  : 5 + Math.min(7, degree) * 0.85;
    const selected = input.selectedId === n.id && !input.hasSelectedPage;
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
      !n.raw && GRAPH_MASTERY_RING[n.mastery]
        ? (GRAPH_MASTERY_RING[n.mastery] ?? null)
        : null;

    let bookTotal = 0;
    let bookComplete = 0;
    let bookProgress = 0;
    let bookRingR = 0;
    let bookCircumference = 0;
    let bookDoneArc = 0;
    let bookMidArc = 0;
    if (isBook) {
      const counts = input.bookCounts(n.id);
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
      selected ||
      hit ||
      k > 1.3 ||
      (!crowded && (!n.book || input.expanded.has(n.book)));
    const reader = !n.book && readersSet.has(n.id);
    const hasAngle = p.angle !== undefined && (Boolean(n.book) || n.concept);
    const cos = hasAngle ? Math.cos(p.angle ?? 0) : reader ? -1 : 1;
    const sin = hasAngle ? Math.sin(p.angle ?? 0) : 0;
    const steep = hasAngle && Math.abs(cos) < 0.35;
    const off = isBook ? r + 16 : r + 7;
    const centred = isHub || (steep && Math.abs(cos) < 0.06);
    const labelX = centred ? 0 : cos < 0 ? -off : off;
    const labelY = isBook
      ? r + 32
      : isHub
        ? r + 18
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
    const baseFont = isBook ? 13.5 : isHub ? 13 : 12;
    const labelFontSize = `${((baseFont * Math.min(1.25, Math.max(1, k))) / k).toFixed(2)}px`;
    const labelText =
      isBook && n.chapterCount
        ? `${n.label}  ·  ${n.chaptersComplete ?? 0}/${n.chapterCount}`
        : isProject && projectChildCount > 0
          ? `${n.label}  ·  ${projectChildCount}`
          : n.label;
    const kindBadge = entityKindLabelOf(n);
    const habitSuffix =
      habitCount > 0
        ? ` · ↻ ${habitCount} ${habitCount === 1 ? 'habit' : 'habits'}`
        : '';
    const hint = isBook
      ? 'Click to open or close the book'
      : n.distill
        ? 'Click to show or hide its pages'
        : '';
    const header = `${kindBadge} · ${n.title}${habitSuffix}`;

    result.push({
      node: n,
      x: p.x,
      y: p.y,
      r,
      isBook,
      isProject,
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
