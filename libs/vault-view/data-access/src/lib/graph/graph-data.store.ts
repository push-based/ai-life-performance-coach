import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import {
  bucketOfNode,
  GRAPH_BUCKETS,
  GRAPH_MASTERY,
  GRAPH_MASTERY_RING,
} from '@askesis/vault-view-util';
import { firstValueFrom } from 'rxjs';
import { GraphApi } from './graph.api.js';
import type {
  GraphNodeDto,
  VaultGraphDto,
  VaultNoteBodyDto,
} from './graph.dto.js';
import { normalizeHttpError } from '../http/http-error.js';
import { createLatestRequestRunner } from '../http/latest-request.js';
import { ShellStore } from '../shell/shell.store.js';

const MASTERY_ORDER: Record<string, number> = {
  tier2_passed: 0,
  tier1_passed: 1,
  attempted: 2,
  unsparred: 3,
};

function compareConceptsByMastery(a: GraphNodeDto, b: GraphNodeDto): number {
  const rankA = MASTERY_ORDER[a.mastery] ?? 99;
  const rankB = MASTERY_ORDER[b.mastery] ?? 99;
  if (rankA !== rankB) return rankA - rankB;
  return a.title.localeCompare(b.title);
}

export interface ExpressionRawSource {
  node: GraphNodeDto;
  direct: boolean;
  viaConcepts: GraphNodeDto[];
}

export interface ExpressionSourceSummary {
  concepts: GraphNodeDto[];
  rawNotes: ExpressionRawSource[];
}

@Injectable()
export class GraphDataStore {
  private readonly api = inject(GraphApi);
  private readonly shell = inject(ShellStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly loader = createLatestRequestRunner(this.destroyRef);

  public readonly graph = signal<VaultGraphDto | null>(null);
  public readonly loading = signal(false);
  public readonly error = signal<string | null>(null);

  public readonly nodes = computed<GraphNodeDto[]>(
    () => this.graph()?.nodes ?? [],
  );

  public readonly byId = computed<ReadonlyMap<string, GraphNodeDto>>(
    () => new Map(this.nodes().map((n) => [n.id, n])),
  );

  public readonly chaptersByBook = computed<
    ReadonlyMap<string, GraphNodeDto[]>
  >(() => {
    const map = new Map<string, GraphNodeDto[]>();
    for (const n of this.nodes()) {
      if (!n.book) continue;
      const list = map.get(n.book) ?? [];
      list.push(n);
      map.set(n.book, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.id < b.id ? -1 : 1));
    }
    return map;
  });

  public readonly readersByBook = computed<ReadonlyMap<string, GraphNodeDto[]>>(
    () => {
      const byId = this.byId();
      const out = new Map<string, GraphNodeDto[]>();
      for (const e of this.graph()?.edges ?? []) {
        const a = byId.get(e.source);
        const b = byId.get(e.target);
        if (!a || !b) continue;
        if (
          a.raw ||
          a.concept ||
          a.expression ||
          a.slide ||
          bucketOfNode(a) !== 'resources'
        )
          continue;
        const book =
          b.rawRole === 'index' ? b : b.book ? byId.get(b.book) : undefined;
        if (!book) continue;
        const list = out.get(book.id) ?? [];
        if (!list.includes(a)) list.push(a);
        out.set(book.id, list);
      }
      for (const list of out.values()) {
        list.sort((x, y) => (x.title < y.title ? -1 : 1));
      }
      return out;
    },
  );

  public readonly conceptsByBook = computed<
    ReadonlyMap<string, GraphNodeDto[]>
  >(() => {
    const byId = this.byId();
    const out = new Map<string, GraphNodeDto[]>();
    for (const book of this.books()) {
      const list = (book.conceptsFrom ?? [])
        .map((id) => byId.get(id))
        .filter((n): n is GraphNodeDto => Boolean(n));
      list.sort(compareConceptsByMastery);
      if (list.length) out.set(book.id, list);
    }
    return out;
  });

  public readonly notesByBook = computed<ReadonlyMap<string, GraphNodeDto[]>>(
    () => {
      const byId = this.byId();
      const out = new Map<string, GraphNodeDto[]>();
      for (const book of this.books()) {
        const list = (book.notesFrom ?? [])
          .map((id) => byId.get(id))
          .filter((n): n is GraphNodeDto => Boolean(n));
        list.sort((a, b) => a.title.localeCompare(b.title));
        if (list.length) out.set(book.id, list);
      }
      return out;
    },
  );

  public readonly readChapters = computed<ReadonlySet<string>>(() => {
    const byId = this.byId();
    const readers = this.readersByBook();
    const out = new Set<string>();
    for (const e of this.graph()?.edges ?? []) {
      const a = byId.get(e.source);
      const b = byId.get(e.target);
      if (a && b?.book && (readers.get(b.book) ?? []).includes(a)) {
        out.add(b.id);
      }
    }
    return out;
  });

  public readonly adjacency = computed<ReadonlyMap<string, Set<string>>>(() => {
    const adj = new Map<string, Set<string>>();
    const touch = (a: string, b: string) => {
      let set = adj.get(a);
      if (!set) {
        set = new Set();
        adj.set(a, set);
      }
      set.add(b);
    };
    for (const e of this.graph()?.edges ?? []) {
      if (e.source === e.target) continue;
      touch(e.source, e.target);
      touch(e.target, e.source);
    }
    return adj;
  });

  public readonly books = computed(() =>
    this.nodes().filter((n) => n.rawRole === 'index'),
  );

  public readonly courses = computed(() =>
    this.nodes().filter((n) => n.rawRole === 'course-index'),
  );

  public readonly lessonsByCourse = computed<
    ReadonlyMap<string, GraphNodeDto[]>
  >(() => {
    const map = new Map<string, GraphNodeDto[]>();
    for (const n of this.nodes()) {
      if (!n.course) continue;
      const list = map.get(n.course) ?? [];
      list.push(n);
      map.set(n.course, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.id < b.id ? -1 : 1));
    }
    return map;
  });

  public readonly conceptsByCourse = computed<
    ReadonlyMap<string, GraphNodeDto[]>
  >(() => {
    const byId = this.byId();
    const out = new Map<string, GraphNodeDto[]>();
    for (const course of this.courses()) {
      const list = (course.conceptsFrom ?? [])
        .map((id) => byId.get(id))
        .filter((n): n is GraphNodeDto => Boolean(n));
      list.sort(compareConceptsByMastery);
      if (list.length) out.set(course.id, list);
    }
    return out;
  });

  public readonly notesByCourse = computed<ReadonlyMap<string, GraphNodeDto[]>>(
    () => {
      const byId = this.byId();
      const out = new Map<string, GraphNodeDto[]>();
      for (const course of this.courses()) {
        const list = (course.notesFrom ?? [])
          .map((id) => byId.get(id))
          .filter((n): n is GraphNodeDto => Boolean(n));
        list.sort((a, b) => a.title.localeCompare(b.title));
        if (list.length) out.set(course.id, list);
      }
      return out;
    },
  );

  public readonly projectByContainer = computed<
    ReadonlyMap<string, GraphNodeDto>
  >(() => {
    const map = new Map<string, GraphNodeDto>();
    for (const n of this.nodes()) {
      if (n.project && n.bucket === 'projects' && n.container) {
        map.set(n.container, n);
      }
    }
    return map;
  });

  public readonly projectNotesByProject = computed<
    ReadonlyMap<string, GraphNodeDto[]>
  >(() => {
    const projects = this.projectByContainer();
    const map = new Map<string, GraphNodeDto[]>();
    for (const n of this.nodes()) {
      if (
        n.expression ||
        n.slide ||
        bucketOfNode(n) !== 'project-notes' ||
        !n.container
      )
        continue;
      const parent = projects.get(n.container);
      if (!parent) continue;
      const list = map.get(parent.id) ?? [];
      list.push(n);
      map.set(parent.id, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.title.localeCompare(b.title));
    }
    return map;
  });

  public readonly workstreamsByProject = computed<
    ReadonlyMap<string, GraphNodeDto[]>
  >(() => {
    const projects = this.projectByContainer();
    const map = new Map<string, GraphNodeDto[]>();
    for (const n of this.nodes()) {
      if (!n.workstream || n.bucket !== 'projects' || !n.container) continue;
      const parent = projects.get(n.container);
      if (!parent) continue;
      const list = map.get(parent.id) ?? [];
      list.push(n);
      map.set(parent.id, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.title.localeCompare(b.title));
    }
    return map;
  });

  public readonly concepts = computed(() =>
    this.nodes().filter((n) => n.concept),
  );

  public readonly expressions = computed(() =>
    this.nodes().filter((n) => n.expression),
  );

  public readonly presentations = computed(() =>
    this.nodes().filter(
      (n) => n.expression && n.expressionKind === 'presentation',
    ),
  );

  public readonly slidesByPresentation = computed<
    ReadonlyMap<string, GraphNodeDto[]>
  >(() => {
    const map = new Map<string, GraphNodeDto[]>();
    for (const n of this.nodes()) {
      if (!n.slide || !n.presentation) continue;
      const list = map.get(n.presentation) ?? [];
      list.push(n);
      map.set(n.presentation, list);
    }
    for (const list of map.values()) {
      list.sort(
        (a, b) =>
          (a.slideOrder ?? Number.POSITIVE_INFINITY) -
            (b.slideOrder ?? Number.POSITIVE_INFINITY) ||
          a.id.localeCompare(b.id),
      );
    }
    return map;
  });

  public readonly sparrable = computed(() =>
    this.nodes().filter(
      (n) => n.bucket === 'resources' && !n.raw && !n.expression && !n.slide,
    ),
  );

  public readonly bucketStats = computed(() =>
    GRAPH_BUCKETS.map(([key, name]) => ({
      key,
      name,
      value: this.nodes().filter((n) => bucketOfNode(n) === key).length,
      color: `var(--${key})`,
    })),
  );

  public readonly masteryStats = computed(() =>
    GRAPH_MASTERY.map(([key, name]) => ({
      key,
      name,
      value: this.sparrable().filter((n) => n.mastery === key).length,
      color: GRAPH_MASTERY_RING[key] ?? 'var(--untouched)',
    })),
  );

  constructor() {
    effect(() => {
      this.shell.refreshCount();
      void this.load();
    });
  }

  public load(): Promise<void> {
    return this.loader.run(this.api.getGraph(), {
      onStart: () => {
        this.loading.set(true);
        this.error.set(null);
      },
      onNext: (data) => {
        this.graph.set(data);
      },
      onError: (err) => {
        this.error.set(normalizeHttpError(err, 'Could not load graph'));
      },
      onFinally: () => {
        this.loading.set(false);
      },
    });
  }

  public isReadingEdge(a: GraphNodeDto, b: GraphNodeDto): boolean {
    const readers = this.readersByBook();
    const bookA = a.rawRole === 'index' ? a.id : a.book;
    const bookB = b.rawRole === 'index' ? b.id : b.book;
    return (
      (bookB ? (readers.get(bookB) ?? []).includes(a) : false) ||
      (bookA ? (readers.get(bookA) ?? []).includes(b) : false)
    );
  }

  public parentProjectId(n: GraphNodeDto): string | null {
    if (
      n.expression ||
      n.slide ||
      n.presentation ||
      bucketOfNode(n) !== 'project-notes' ||
      !n.container
    )
      return null;
    return this.projectByContainer().get(n.container)?.id ?? null;
  }

  public expressionSources(nodeId: string): ExpressionSourceSummary {
    const node = this.byId().get(nodeId);
    if (!node?.expression) return { concepts: [], rawNotes: [] };
    const byId = this.byId();
    const adj = this.adjacency();
    const concepts = (node.sourceConcepts ?? [])
      .map((id) => byId.get(id))
      .filter((n): n is GraphNodeDto => Boolean(n))
      .sort(compareConceptsByMastery);
    const hasDirectList = Array.isArray(node.directSourceRawNotes);
    const directSet = new Set(node.directSourceRawNotes ?? []);
    const rawNotes: ExpressionRawSource[] = [];
    for (const rawId of node.sourceRawNotes ?? []) {
      const rawNode = byId.get(rawId);
      if (!rawNode) continue;
      const viaConcepts = concepts.filter(
        (c) =>
          Boolean(adj.get(c.id)?.has(rawId)) ||
          Boolean(rawNode.conceptsFrom?.includes(c.id)),
      );
      const direct = hasDirectList
        ? directSet.has(rawId)
        : viaConcepts.length === 0;
      rawNotes.push({ node: rawNode, direct, viaConcepts });
    }
    rawNotes.sort((a, b) => a.node.title.localeCompare(b.node.title));
    return { concepts, rawNotes };
  }

  public expressionsFor(nodeId: string): GraphNodeDto[] {
    const node = this.byId().get(nodeId);
    if (!node?.expressionsFrom?.length) return [];
    const byId = this.byId();
    return node.expressionsFrom
      .map((id) => byId.get(id))
      .filter((n): n is GraphNodeDto => Boolean(n))
      .sort((a, b) => {
        const da = a.publishedOn ?? '';
        const db = b.publishedOn ?? '';
        if (da !== db) return db.localeCompare(da);
        return a.title.localeCompare(b.title);
      });
  }

  public presentationCounts(presId: string): {
    slides: GraphNodeDto[];
    total: number;
    progressed: number;
    ready: number;
    promptedOnly: number;
    idea: number;
  } {
    const slides = this.slidesByPresentation().get(presId) ?? [];
    const ready = slides.filter((s) => s.slideStatus === 'ready').length;
    const promptedOnly = slides.filter(
      (s) => s.slideStatus === 'prompted',
    ).length;
    const progressed = ready + promptedOnly;
    return {
      slides,
      total: slides.length,
      progressed,
      ready,
      promptedOnly,
      idea: Math.max(0, slides.length - progressed),
    };
  }

  public conceptsForSlide(slideId: string): GraphNodeDto[] {
    const slide = this.byId().get(slideId);
    if (!slide?.sourceConcepts?.length) return [];
    const byId = this.byId();
    return slide.sourceConcepts
      .map((id) => byId.get(id))
      .filter((n): n is GraphNodeDto => Boolean(n))
      .sort(compareConceptsByMastery);
  }

  public courseCounts(courseId: string): {
    lessons: GraphNodeDto[];
    total: number;
    complete: number;
    progress: number;
    untouched: number;
  } {
    const course = this.byId().get(courseId);
    const lessons = this.lessonsByCourse().get(courseId) ?? [];
    const complete = course?.lessonsComplete ?? 0;
    const progress = lessons.filter(
      (l) => l.distill?.state === 'in_progress',
    ).length;
    return {
      lessons,
      total: lessons.length,
      complete,
      progress,
      untouched: Math.max(0, lessons.length - complete - progress),
    };
  }

  public bookCounts(bookId: string): {
    chapters: GraphNodeDto[];
    total: number;
    complete: number;
    progress: number;
    untouched: number;
  } {
    const chapters = this.chaptersByBook().get(bookId) ?? [];
    const complete = chapters.filter(
      (c) => c.distill?.state === 'complete',
    ).length;
    const progress = chapters.filter(
      (c) => c.distill?.state === 'in_progress',
    ).length;
    return {
      chapters,
      total: chapters.length,
      complete,
      progress,
      untouched: chapters.length - complete - progress,
    };
  }

  public conceptsForChapter(chapterId: string): GraphNodeDto[] {
    const chapter = this.byId().get(chapterId);
    if (!chapter?.conceptsFrom?.length) return [];
    const byId = this.byId();
    return chapter.conceptsFrom
      .map((id) => byId.get(id))
      .filter((n): n is GraphNodeDto => Boolean(n))
      .sort(compareConceptsByMastery);
  }

  public resolveTarget(target: string): GraphNodeDto | null {
    const t = target.split('#')[0].trim();
    if (!t) return null;
    const path = t.endsWith('.md') ? t : `${t}.md`;
    const direct = this.byId().get(path);
    if (direct) return direct;
    const all = this.nodes();
    return (
      all.find((n) => n.id.endsWith(`/${path}`) || n.id === path) ??
      all.find((n) => n.title === t) ??
      null
    );
  }

  public async fetchNoteBody(noteId: string): Promise<VaultNoteBodyDto | null> {
    try {
      return await firstValueFrom(this.api.getNoteBody(noteId));
    } catch {
      return null;
    }
  }
}
