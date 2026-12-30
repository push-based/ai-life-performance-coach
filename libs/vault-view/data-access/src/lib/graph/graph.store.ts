import { inject, Injectable, type Provider } from '@angular/core';
import type {
  BookConceptLayoutMode,
  DistillMarkOp,
  GraphBucketKey,
  GraphExpressionKindKey,
  GraphKindKey,
  GraphLensKey,
  GraphMasteryKey,
  GraphWorkstreamStateKey,
} from '@askesis/vault-view-util';
import { DistillStore, type SelectedPageRef } from './distill.store.js';
import {
  GraphDataStore,
  type ExpressionSourceSummary,
} from './graph-data.store.js';
import { GraphFilterStore } from './graph-filter.store.js';
import type {
  BookPageDto,
  GraphNodeDto,
  VaultNoteBodyDto,
} from './graph.dto.js';
import { ToastStore, type DistillToast } from './toast.store.js';

export function provideGraphStores(): Provider[] {
  return [
    ToastStore,
    GraphDataStore,
    GraphFilterStore,
    DistillStore,
    GraphStore,
  ];
}

@Injectable()
export class GraphStore {
  private readonly data = inject(GraphDataStore);
  private readonly filters = inject(GraphFilterStore);
  private readonly distill = inject(DistillStore);
  private readonly toastStore = inject(ToastStore);

  public readonly graph = this.data.graph;
  public readonly loading = this.data.loading;
  public readonly error = this.data.error;
  public readonly nodes = this.data.nodes;
  public readonly byId = this.data.byId;
  public readonly chaptersByBook = this.data.chaptersByBook;
  public readonly readersByBook = this.data.readersByBook;
  public readonly conceptsByBook = this.data.conceptsByBook;
  public readonly notesByBook = this.data.notesByBook;
  public readonly readChapters = this.data.readChapters;
  public readonly adjacency = this.data.adjacency;
  public readonly books = this.data.books;
  public readonly courses = this.data.courses;
  public readonly lessonsByCourse = this.data.lessonsByCourse;
  public readonly conceptsByCourse = this.data.conceptsByCourse;
  public readonly notesByCourse = this.data.notesByCourse;
  public readonly projectNotesByProject = this.data.projectNotesByProject;
  public readonly workstreamsByProject = this.data.workstreamsByProject;
  public readonly concepts = this.data.concepts;
  public readonly expressions = this.data.expressions;
  public readonly presentations = this.data.presentations;
  public readonly slidesByPresentation = this.data.slidesByPresentation;
  public readonly sparrable = this.data.sparrable;
  public readonly bucketStats = this.data.bucketStats;
  public readonly masteryStats = this.data.masteryStats;

  public readonly selectedId = this.filters.selectedId;
  public readonly query = this.filters.query;
  public readonly filtersOpen = this.filters.filtersOpen;
  public readonly conceptLayout = this.filters.conceptLayout;
  public readonly activeLens = this.filters.activeLens;
  public readonly hasActiveFilters = this.filters.hasActiveFilters;
  public readonly hiddenBuckets = this.filters.hiddenBuckets;
  public readonly hiddenKinds = this.filters.hiddenKinds;
  public readonly hiddenExpressionKinds = this.filters.hiddenExpressionKinds;
  public readonly expressionLineageIds = this.filters.expressionLineageIds;
  public readonly hiddenPlanLevels = this.filters.hiddenPlanLevels;
  public readonly hiddenWorkstreamStates = this.filters.hiddenWorkstreamStates;
  public readonly hiddenMastery = this.filters.hiddenMastery;
  public readonly expandedBooks = this.filters.expandedBooks;
  public readonly expandedCourses = this.filters.expandedCourses;
  public readonly expandedProjects = this.filters.expandedProjects;
  public readonly expandedPresentations = this.filters.expandedPresentations;
  public readonly openChapters = this.filters.openChapters;
  public readonly selectedNode = this.filters.selectedNode;
  public readonly selectedNeighbors = this.filters.selectedNeighbors;
  public readonly visibleNodes = this.filters.visibleNodes;
  public readonly canvasVisibleIds = this.filters.canvasVisibleIds;

  public readonly selectedPage = this.distill.selectedPage;
  public readonly focusPage = this.distill.focusPage;
  public readonly pageCache = this.distill.pageCache;

  public readonly toast = this.toastStore.toast;

  public load(): Promise<void> {
    return this.data.load();
  }

  public select(id: string | null): void {
    this.distill.clearSelectedPage();
    this.filters.select(id);
  }

  public selectPage(chapterId: string, page: number): void {
    this.distill.selectPage(chapterId, page);
  }

  public clearSelectedPage(): void {
    this.distill.clearSelectedPage();
  }

  public setQuery(value: string): void {
    this.filters.setQuery(value);
  }

  public setConceptLayout(mode: BookConceptLayoutMode): void {
    this.filters.setConceptLayout(mode);
  }

  public setLens(lens: GraphLensKey): void {
    this.filters.setLens(lens);
  }

  public resetFilters(): void {
    this.filters.resetFilters();
  }

  public toggleFilters(): void {
    this.filters.toggleFilters();
  }

  public toggleBucket(key: GraphBucketKey): void {
    this.filters.toggleBucket(key);
  }

  public toggleKind(key: GraphKindKey): void {
    this.filters.toggleKind(key);
  }

  public toggleExpressionKind(key: GraphExpressionKindKey): void {
    this.filters.toggleExpressionKind(key);
  }

  public clearExpressionKinds(): void {
    this.filters.clearExpressionKinds();
  }

  public togglePlanLevel(key: string): void {
    this.filters.togglePlanLevel(key);
  }

  public toggleWorkstreamState(key: GraphWorkstreamStateKey): void {
    this.filters.toggleWorkstreamState(key);
  }

  public toggleMastery(key: GraphMasteryKey): void {
    this.filters.toggleMastery(key);
  }

  public toggleBook(bookId: string): boolean {
    return this.filters.toggleBook(bookId);
  }

  public toggleCourse(courseId: string): boolean {
    return this.filters.toggleCourse(courseId);
  }

  public toggleProject(projectId: string): boolean {
    return this.filters.toggleProject(projectId);
  }

  public togglePresentation(presId: string): boolean {
    return this.filters.togglePresentation(presId);
  }

  public toggleChapterPages(chapterId: string): boolean {
    return this.filters.toggleChapterPages(chapterId);
  }

  public expandBookForNode(node: GraphNodeDto): void {
    this.filters.expandContainerForNode(node);
  }

  public expandContainerForNode(node: GraphNodeDto): void {
    this.filters.expandContainerForNode(node);
  }

  public parentProjectId(node: GraphNodeDto): string | null {
    return this.data.parentProjectId(node);
  }

  public expressionSources(nodeId: string): ExpressionSourceSummary {
    return this.data.expressionSources(nodeId);
  }

  public expressionsFor(nodeId: string): GraphNodeDto[] {
    return this.data.expressionsFor(nodeId);
  }

  public presentationCounts(presId: string): {
    slides: GraphNodeDto[];
    total: number;
    progressed: number;
    ready: number;
    promptedOnly: number;
    idea: number;
  } {
    return this.data.presentationCounts(presId);
  }

  public conceptsForSlide(slideId: string): GraphNodeDto[] {
    return this.data.conceptsForSlide(slideId);
  }

  public courseCounts(courseId: string): {
    lessons: GraphNodeDto[];
    total: number;
    complete: number;
    progress: number;
    untouched: number;
  } {
    return this.data.courseCounts(courseId);
  }

  public isReadingEdge(a: GraphNodeDto, b: GraphNodeDto): boolean {
    return this.data.isReadingEdge(a, b);
  }

  public matchesQuery(n: GraphNodeDto): boolean {
    return this.filters.matchesQuery(n);
  }

  public bookCounts(bookId: string): {
    chapters: GraphNodeDto[];
    total: number;
    complete: number;
    progress: number;
    untouched: number;
  } {
    return this.data.bookCounts(bookId);
  }

  public conceptsForChapter(chapterId: string): GraphNodeDto[] {
    return this.data.conceptsForChapter(chapterId);
  }

  public resolveTarget(target: string): GraphNodeDto | null {
    return this.data.resolveTarget(target);
  }

  public fetchNoteBody(noteId: string): Promise<VaultNoteBodyDto | null> {
    return this.data.fetchNoteBody(noteId);
  }

  public pageKey(chapterId: string, page: number): string {
    return this.distill.pageKey(chapterId, page);
  }

  public cachedPage(chapterId: string, page: number): BookPageDto | null {
    return this.distill.cachedPage(chapterId, page);
  }

  public loadPage(
    chapterId: string,
    page: number,
    force = false,
  ): Promise<BookPageDto | null> {
    return this.distill.loadPage(chapterId, page, force);
  }

  public openFocus(chapterId: string, page: number): void {
    this.distill.openFocus(chapterId, page);
  }

  public closeFocus(): void {
    this.distill.closeFocus();
  }

  public stepSelectedPage(dir: 1 | -1): void {
    this.distill.stepSelectedPage(dir);
  }

  public stepFocusPage(dir: 1 | -1): void {
    this.distill.stepFocusPage(dir);
  }

  public adjacentPage(
    chapterId: string,
    page: number,
    dir: 1 | -1,
  ): SelectedPageRef | null {
    return this.distill.adjacentPage(chapterId, page, dir);
  }

  public markPassage(
    chapterId: string,
    page: number,
    start: number,
    end: number,
    mark: DistillMarkOp,
  ): Promise<boolean> {
    return this.distill.markPassage(chapterId, page, start, end, mark);
  }

  public savePageSummary(
    chapterId: string,
    page: number,
    text: string,
  ): Promise<boolean> {
    return this.distill.savePageSummary(chapterId, page, text);
  }

  public saveChapterSummary(chapterId: string, text: string): Promise<boolean> {
    return this.distill.saveChapterSummary(chapterId, text);
  }

  public showToast(text: string, kind: DistillToast['kind']): void {
    this.toastStore.show(text, kind);
  }
}
