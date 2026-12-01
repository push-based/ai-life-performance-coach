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
} from '@ai-coach/vault-view-util';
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
        if (a.raw || a.concept || bucketOfNode(a) !== 'resources') continue;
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

  public readonly concepts = computed(() =>
    this.nodes().filter((n) => n.concept),
  );

  public readonly sparrable = computed(() =>
    this.nodes().filter((n) => n.bucket === 'resources' && !n.raw),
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
