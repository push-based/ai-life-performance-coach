import { DOCUMENT } from '@angular/common';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import {
  bucketOfNode,
  kindOfNode,
  nodeMatchesLens,
  type BookConceptLayoutMode,
  type GraphBucketKey,
  type GraphExpressionKindKey,
  type GraphKindKey,
  type GraphLensKey,
  type GraphMasteryKey,
  type GraphWorkstreamStateKey,
} from '@askesis/vault-view-util';
import { GraphDataStore } from './graph-data.store.js';
import type { GraphNodeDto } from './graph.dto.js';
import { UrlHashService } from '../shell/url-hash.service.js';

const CONCEPT_LAYOUT_STORAGE_KEY = 'vault-view:book-concept-layout';
const GRAPH_LENS_STORAGE_KEY = 'vault-view:graph-lens';

@Injectable()
export class GraphFilterStore {
  private readonly data = inject(GraphDataStore);
  private readonly urlHash = inject(UrlHashService);
  private readonly doc = inject(DOCUMENT);

  public readonly selectedId = signal<string | null>(null);
  public readonly query = signal('');
  public readonly filtersOpen = signal(false);
  public readonly conceptLayout = signal<BookConceptLayoutMode>(
    this.readConceptLayout(),
  );
  public readonly activeLens = signal<GraphLensKey>(this.readLens());

  public readonly hiddenBuckets = signal<ReadonlySet<GraphBucketKey>>(
    new Set(['archive']),
  );
  public readonly hiddenKinds = signal<ReadonlySet<GraphKindKey>>(new Set());
  public readonly hiddenExpressionKinds = signal<
    ReadonlySet<GraphExpressionKindKey>
  >(new Set());
  public readonly hiddenPlanLevels = signal<ReadonlySet<string>>(new Set());
  public readonly hiddenWorkstreamStates = signal<
    ReadonlySet<GraphWorkstreamStateKey>
  >(new Set());
  public readonly hiddenMastery = signal<ReadonlySet<GraphMasteryKey>>(
    new Set(),
  );
  public readonly expandedBooks = signal<ReadonlySet<string>>(new Set());
  public readonly expandedCourses = signal<ReadonlySet<string>>(new Set());
  public readonly expandedProjects = signal<ReadonlySet<string>>(new Set());
  public readonly expandedPresentations = signal<ReadonlySet<string>>(
    new Set(),
  );
  public readonly openChapters = signal<ReadonlySet<string>>(new Set());

  public readonly selectedNode = computed<GraphNodeDto | null>(() => {
    const id = this.selectedId();
    return id ? (this.data.byId().get(id) ?? null) : null;
  });

  public readonly selectedNeighbors = computed<GraphNodeDto[]>(() => {
    const sel = this.selectedNode();
    if (!sel) return [];
    const byId = this.data.byId();
    return [...(this.data.adjacency().get(sel.id) ?? [])]
      .map((id) => byId.get(id))
      .filter((n): n is GraphNodeDto => Boolean(n));
  });

  private readonly bookLinkedIds = computed<ReadonlySet<string>>(() => {
    const ids = new Set<string>();
    for (const list of this.data.readersByBook().values()) {
      for (const n of list) ids.add(n.id);
    }
    for (const list of this.data.conceptsByBook().values()) {
      for (const n of list) ids.add(n.id);
    }
    for (const list of this.data.notesByBook().values()) {
      for (const n of list) ids.add(n.id);
    }
    for (const list of this.data.conceptsByCourse().values()) {
      for (const n of list) ids.add(n.id);
    }
    for (const list of this.data.notesByCourse().values()) {
      for (const n of list) ids.add(n.id);
    }
    return ids;
  });

  public readonly expressionLineageIds = computed<ReadonlySet<string>>(() => {
    const byId = this.data.byId();
    const hiddenB = this.hiddenBuckets();
    const hiddenK = this.hiddenKinds();
    const hiddenEK = this.hiddenExpressionKinds();
    const ids = new Set<string>();
    if (hiddenK.has('expression')) return ids;
    for (const expr of this.data.expressions()) {
      if (hiddenB.has(bucketOfNode(expr))) continue;
      if (expr.expressionKind && hiddenEK.has(expr.expressionKind)) continue;
      for (const cId of expr.sourceConcepts ?? []) ids.add(cId);
      for (const rId of expr.sourceRawNotes ?? []) {
        ids.add(rId);
        const rawNode = byId.get(rId);
        if (rawNode?.book) ids.add(rawNode.book);
        if (rawNode?.course) ids.add(rawNode.course);
      }
    }
    return ids;
  });

  public readonly hasActiveFilters = computed<boolean>(() => {
    const hiddenB = this.hiddenBuckets();
    const defaultBuckets = hiddenB.size === 1 && hiddenB.has('archive');
    return (
      this.activeLens() !== 'all' ||
      this.query().trim().length > 0 ||
      !defaultBuckets ||
      this.hiddenKinds().size > 0 ||
      this.hiddenExpressionKinds().size > 0 ||
      this.hiddenPlanLevels().size > 0 ||
      this.hiddenWorkstreamStates().size > 0 ||
      this.hiddenMastery().size > 0
    );
  });

  public readonly visibleNodes = computed<GraphNodeDto[]>(() => {
    const lens = this.activeLens();
    const bookLinked = this.bookLinkedIds();
    const expressionLineage = this.expressionLineageIds();
    const hiddenB = this.hiddenBuckets();
    const hiddenK = this.hiddenKinds();
    const hiddenEK = this.hiddenExpressionKinds();
    const hiddenP = this.hiddenPlanLevels();
    const hiddenW = this.hiddenWorkstreamStates();
    const hiddenM = this.hiddenMastery();
    const q = this.query().trim().toLowerCase();
    return this.data.nodes().filter((n) => {
      if (
        !nodeMatchesLens(
          n,
          lens,
          bookLinked.has(n.id),
          expressionLineage.has(n.id),
        )
      ) {
        return false;
      }
      if (hiddenB.has(bucketOfNode(n))) return false;
      if (hiddenK.has(kindOfNode(n))) return false;
      if (n.expression && n.expressionKind && hiddenEK.has(n.expressionKind)) {
        return false;
      }
      if (n.slide && hiddenEK.has('presentation')) {
        return false;
      }
      if (n.planLevel && hiddenP.has(n.planLevel)) return false;
      if (
        n.workstream &&
        n.bucket === 'projects' &&
        n.workstreamStatus &&
        hiddenW.has(n.workstreamStatus)
      ) {
        return false;
      }
      if (!n.raw && !n.expression && !n.slide && hiddenM.has(n.mastery))
        return false;
      if (q && !(n.title + ' ' + n.id).toLowerCase().includes(q)) return false;
      return true;
    });
  });

  public readonly canvasVisibleIds = computed<ReadonlySet<string>>(() => {
    const lens = this.activeLens();
    const bookLinked = this.bookLinkedIds();
    const expressionLineage = this.expressionLineageIds();
    const hiddenB = this.hiddenBuckets();
    const hiddenK = this.hiddenKinds();
    const hiddenEK = this.hiddenExpressionKinds();
    const hiddenP = this.hiddenPlanLevels();
    const hiddenW = this.hiddenWorkstreamStates();
    const hiddenM = this.hiddenMastery();
    const expanded = this.expandedBooks();
    const expandedCourses = this.expandedCourses();
    const expandedProjects = this.expandedProjects();
    const expandedPresentations = this.expandedPresentations();
    const focal = this.selectedNode();

    const shown = new Set<string>();
    for (const n of this.data.nodes()) {
      if (n.book && !expanded.has(n.book)) continue;
      if (n.course && !expandedCourses.has(n.course)) continue;
      if (n.presentation && !expandedPresentations.has(n.presentation))
        continue;
      const parentProject = this.data.parentProjectId(n);
      if (parentProject && !expandedProjects.has(parentProject)) continue;
      if (
        !nodeMatchesLens(
          n,
          lens,
          bookLinked.has(n.id),
          expressionLineage.has(n.id),
        )
      ) {
        continue;
      }
      if (hiddenB.has(bucketOfNode(n))) continue;
      if (hiddenK.has(kindOfNode(n))) continue;
      if (n.expression && n.expressionKind && hiddenEK.has(n.expressionKind)) {
        continue;
      }
      if (n.slide && hiddenEK.has('presentation')) {
        continue;
      }
      if (n.planLevel && hiddenP.has(n.planLevel)) continue;
      if (
        n.workstream &&
        n.bucket === 'projects' &&
        n.workstreamStatus &&
        hiddenW.has(n.workstreamStatus)
      ) {
        continue;
      }
      if (!this.isDailyAllowed(n, focal)) continue;
      if (!n.raw && !n.expression && !n.slide && hiddenM.has(n.mastery))
        continue;
      shown.add(n.id);
    }

    if (focal) {
      const keep = this.neighbourhoodOf(focal);
      for (const id of [...shown]) {
        if (!keep.has(id)) shown.delete(id);
      }
    }
    return shown;
  });

  constructor() {
    const open = this.urlHash.readParam('open');
    if (open) this.selectedId.set(open);

    effect(() => {
      const graph = this.data.graph();
      if (!graph) return;
      const validIds = new Set(graph.nodes.map((n) => n.id));
      this.expandedBooks.update(
        (set) => new Set([...set].filter((id) => validIds.has(id))),
      );
      this.expandedCourses.update(
        (set) => new Set([...set].filter((id) => validIds.has(id))),
      );
      this.expandedProjects.update(
        (set) => new Set([...set].filter((id) => validIds.has(id))),
      );
      this.expandedPresentations.update(
        (set) => new Set([...set].filter((id) => validIds.has(id))),
      );
      this.openChapters.update(
        (set) => new Set([...set].filter((id) => validIds.has(id))),
      );
      const selected = this.selectedNode();
      if (selected) {
        this.expandContainerForNode(selected);
      }
    });
  }

  public select(id: string | null): void {
    this.selectedId.set(id);
  }

  public setQuery(value: string): void {
    this.query.set(value);
  }

  public setConceptLayout(mode: BookConceptLayoutMode): void {
    this.conceptLayout.set(mode);
    try {
      this.doc.defaultView?.localStorage?.setItem(
        CONCEPT_LAYOUT_STORAGE_KEY,
        mode,
      );
    } catch {
      return;
    }
  }

  public setLens(lens: GraphLensKey): void {
    this.activeLens.set(lens);
    const sel = this.selectedNode();
    if (
      sel &&
      !nodeMatchesLens(
        sel,
        lens,
        this.bookLinkedIds().has(sel.id),
        this.expressionLineageIds().has(sel.id),
      )
    ) {
      this.selectedId.set(null);
    }
    try {
      this.doc.defaultView?.localStorage?.setItem(GRAPH_LENS_STORAGE_KEY, lens);
    } catch {
      return;
    }
  }

  public resetFilters(): void {
    this.setLens('all');
    this.query.set('');
    this.hiddenBuckets.set(new Set(['archive']));
    this.hiddenKinds.set(new Set());
    this.hiddenExpressionKinds.set(new Set());
    this.hiddenPlanLevels.set(new Set());
    this.hiddenWorkstreamStates.set(new Set());
    this.hiddenMastery.set(new Set());
  }

  public toggleFilters(): void {
    this.filtersOpen.update((v) => !v);
  }

  public toggleBucket(key: GraphBucketKey): void {
    this.hiddenBuckets.update((set) => this.toggleInSet(set, key));
  }

  public toggleKind(key: GraphKindKey): void {
    this.hiddenKinds.update((set) => this.toggleInSet(set, key));
  }

  public toggleExpressionKind(key: GraphExpressionKindKey): void {
    this.hiddenExpressionKinds.update((set) => this.toggleInSet(set, key));
  }

  public clearExpressionKinds(): void {
    this.hiddenExpressionKinds.set(new Set());
  }

  public togglePlanLevel(key: string): void {
    this.hiddenPlanLevels.update((set) => this.toggleInSet(set, key));
  }

  public toggleWorkstreamState(key: GraphWorkstreamStateKey): void {
    this.hiddenWorkstreamStates.update((set) => this.toggleInSet(set, key));
  }

  public toggleMastery(key: GraphMasteryKey): void {
    this.hiddenMastery.update((set) => this.toggleInSet(set, key));
  }

  public toggleBook(bookId: string): boolean {
    const wasExpanded = this.expandedBooks().has(bookId);
    this.expandedBooks.update((set) => this.toggleInSet(set, bookId));
    if (wasExpanded) {
      const chapters = this.data.chaptersByBook().get(bookId) ?? [];
      this.openChapters.update((set) => {
        const next = new Set(set);
        for (const c of chapters) next.delete(c.id);
        return next;
      });
    }
    return !wasExpanded;
  }

  public toggleCourse(courseId: string): boolean {
    const wasExpanded = this.expandedCourses().has(courseId);
    this.expandedCourses.update((set) => this.toggleInSet(set, courseId));
    return !wasExpanded;
  }

  public toggleProject(projectId: string): boolean {
    const wasExpanded = this.expandedProjects().has(projectId);
    this.expandedProjects.update((set) => this.toggleInSet(set, projectId));
    return !wasExpanded;
  }

  public togglePresentation(presId: string): boolean {
    const wasExpanded = this.expandedPresentations().has(presId);
    this.expandedPresentations.update((set) => this.toggleInSet(set, presId));
    return !wasExpanded;
  }

  public toggleChapterPages(chapterId: string): boolean {
    const wasOpen = this.openChapters().has(chapterId);
    const chapter = this.data.byId().get(chapterId);
    this.openChapters.update((set) => {
      const next = new Set(set);
      if (wasOpen) {
        next.delete(chapterId);
        return next;
      }
      if (chapter?.book) {
        for (const sibling of this.data.chaptersByBook().get(chapter.book) ??
          []) {
          next.delete(sibling.id);
        }
      }
      next.add(chapterId);
      return next;
    });
    return !wasOpen;
  }

  public expandContainerForNode(node: GraphNodeDto): void {
    if (node.book && !this.expandedBooks().has(node.book)) {
      this.expandedBooks.update((set) => {
        const next = new Set(set);
        next.add(node.book as string);
        return next;
      });
    }
    if (node.course && !this.expandedCourses().has(node.course)) {
      this.expandedCourses.update((set) => {
        const next = new Set(set);
        next.add(node.course as string);
        return next;
      });
    }
    if (
      node.presentation &&
      !this.expandedPresentations().has(node.presentation)
    ) {
      this.expandedPresentations.update((set) => {
        const next = new Set(set);
        next.add(node.presentation as string);
        return next;
      });
    }
    const parentProject = this.data.parentProjectId(node);
    if (parentProject && !this.expandedProjects().has(parentProject)) {
      this.expandedProjects.update((set) => {
        const next = new Set(set);
        next.add(parentProject);
        return next;
      });
    }
  }

  public expandBookForNode(node: GraphNodeDto): void {
    this.expandContainerForNode(node);
  }

  public ensureChapterOpen(chapterId: string): void {
    const ch = this.data.byId().get(chapterId);
    if (ch?.book) {
      this.expandedBooks.update((set) => {
        const next = new Set(set);
        next.add(ch.book as string);
        return next;
      });
    }
    this.openChapters.update((set) => {
      const next = new Set(set);
      next.add(chapterId);
      return next;
    });
  }

  public matchesQuery(n: GraphNodeDto): boolean {
    const q = this.query().trim().toLowerCase();
    return !q || (n.title + ' ' + n.id).toLowerCase().includes(q);
  }

  private isOwnerFocus(n: GraphNodeDto | null): boolean {
    if (!n) return false;
    const b = bucketOfNode(n);
    return b === 'projects' || b === 'workstreams' || b === 'areas';
  }

  private isDailyAllowed(n: GraphNodeDto, focal: GraphNodeDto | null): boolean {
    if (n.planLevel !== 'day') return true;
    return (
      focal === n ||
      this.isOwnerFocus(focal) ||
      Boolean(focal && focal.planLevel === 'week')
    );
  }

  private neighbourhoodOf(n: GraphNodeDto): ReadonlySet<string> {
    const byId = this.data.byId();
    const expanded = this.expandedBooks();
    const expandedCourses = this.expandedCourses();
    const expandedProjects = this.expandedProjects();
    const expandedPresentations = this.expandedPresentations();
    const keep = new Set<string>([n.id]);
    const book = n.rawRole === 'index' ? n.id : n.book;
    const bookChapterIds = new Set<string>();
    if (book) {
      keep.add(book);
      for (const c of this.data.chaptersByBook().get(book) ?? []) {
        keep.add(c.id);
        bookChapterIds.add(c.id);
      }
    }
    const course = n.rawRole === 'course-index' ? n.id : n.course;
    const courseLessonIds = new Set<string>();
    if (course) {
      keep.add(course);
      for (const l of this.data.lessonsByCourse().get(course) ?? []) {
        keep.add(l.id);
        courseLessonIds.add(l.id);
      }
    }
    if (n.rawRole === 'index' || n.rawRole === 'course-index') {
      for (const id of n.conceptsFrom ?? []) keep.add(id);
      for (const id of n.notesFrom ?? []) keep.add(id);
    } else if (n.rawRole === 'chapter' || n.rawRole === 'lesson') {
      for (const id of n.conceptsFrom ?? []) keep.add(id);
    }
    const parentProject = this.data.parentProjectId(n);
    if (parentProject) keep.add(parentProject);
    if (n.project && n.bucket === 'projects') {
      for (const ch of this.data.projectNotesByProject().get(n.id) ?? []) {
        keep.add(ch.id);
      }
      for (const ws of this.data.workstreamsByProject().get(n.id) ?? []) {
        keep.add(ws.id);
      }
    }
    const projectWorkstreams =
      bucketOfNode(n) === 'projects' && n.container
        ? new Set(
            this.data
              .nodes()
              .filter(
                (w) =>
                  w.workstream &&
                  w.bucket === 'projects' &&
                  w.container === n.container,
              )
              .map((w) => w.id),
          )
        : null;

    const anchor = (
      node: GraphNodeDto | undefined,
    ): GraphNodeDto | undefined => {
      if (!node) return undefined;
      if (node.book && !expanded.has(node.book)) return byId.get(node.book);
      if (node.course && !expandedCourses.has(node.course)) {
        return byId.get(node.course);
      }
      if (node.presentation && !expandedPresentations.has(node.presentation)) {
        return byId.get(node.presentation);
      }
      const proj = this.data.parentProjectId(node);
      if (proj && !expandedProjects.has(proj)) return byId.get(proj);
      return node;
    };

    const keepAnchored = (id: string): void => {
      const resolved = anchor(byId.get(id));
      keep.add(resolved ? resolved.id : id);
    };

    if (n.expression) {
      if (n.expressionKind === 'presentation') {
        for (const s of this.data.slidesByPresentation().get(n.id) ?? []) {
          keep.add(s.id);
        }
      }
      for (const id of n.sourceConcepts ?? []) keepAnchored(id);
      for (const id of n.sourceRawNotes ?? []) keepAnchored(id);
    }
    if (n.slide) {
      if (n.presentation) {
        keep.add(n.presentation);
        for (const s of this.data.slidesByPresentation().get(n.presentation) ??
          []) {
          keep.add(s.id);
        }
      }
      for (const id of n.sourceConcepts ?? []) keepAnchored(id);
      for (const id of n.sourceRawNotes ?? []) keepAnchored(id);
    }
    if (n.concept) {
      for (const id of n.expressionsFrom ?? []) keep.add(id);
    }
    if (n.raw) {
      const adj = this.data.adjacency();
      for (const id of n.expressionsFrom ?? []) {
        keep.add(id);
        const expr = byId.get(id);
        for (const cId of expr?.sourceConcepts ?? []) {
          const cAdj = adj.get(cId);
          const connected =
            Boolean(n.conceptsFrom?.includes(cId)) ||
            Boolean(cAdj?.has(n.id)) ||
            [...bookChapterIds].some((chId) => Boolean(cAdj?.has(chId))) ||
            [...courseLessonIds].some((lsId) => Boolean(cAdj?.has(lsId)));
          if (connected) keep.add(cId);
        }
      }
    }

    for (const e of this.data.graph()?.edges ?? []) {
      let a = anchor(byId.get(e.source));
      let b = anchor(byId.get(e.target));
      if (a && b && this.data.isReadingEdge(a, b)) {
        if (b.book) b = byId.get(b.book);
        if (a.book) a = byId.get(a.book);
      }
      if (!a || !b || a === b) continue;
      if (a.id === n.id) keep.add(b.id);
      if (b.id === n.id) keep.add(a.id);
      if (n.rawRole === 'index') {
        if (bookChapterIds.has(a.id)) keep.add(b.id);
        if (bookChapterIds.has(b.id)) keep.add(a.id);
      }
      if (n.rawRole === 'course-index') {
        if (courseLessonIds.has(a.id)) keep.add(b.id);
        if (courseLessonIds.has(b.id)) keep.add(a.id);
      }
      if (projectWorkstreams) {
        if (projectWorkstreams.has(a.id) && b.planLevel === 'day') {
          keep.add(a.id);
          keep.add(b.id);
        }
        if (projectWorkstreams.has(b.id) && a.planLevel === 'day') {
          keep.add(b.id);
          keep.add(a.id);
        }
      }
    }
    return keep;
  }

  private readConceptLayout(): BookConceptLayoutMode {
    try {
      const saved = this.doc.defaultView?.localStorage?.getItem(
        CONCEPT_LAYOUT_STORAGE_KEY,
      );
      return saved === 'orbital' ? 'orbital' : 'side-by-side';
    } catch {
      return 'side-by-side';
    }
  }

  private readLens(): GraphLensKey {
    try {
      const saved = this.doc.defaultView?.localStorage?.getItem(
        GRAPH_LENS_STORAGE_KEY,
      );
      return saved === 'learning' ||
        saved === 'expression' ||
        saved === 'execution'
        ? saved
        : 'all';
    } catch {
      return 'all';
    }
  }

  private toggleInSet<T>(set: ReadonlySet<T>, key: T): ReadonlySet<T> {
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  }
}
