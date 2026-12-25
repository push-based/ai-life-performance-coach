import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';
import { ClimbApi } from './climb.api.js';
import type {
  BoardDrawingDto,
  ClimbBookDto,
  ClimbConceptDto,
  ClimbTargetDto,
  ClimbViewDto,
  GenerateMarkInputDto,
  GenerateResultDto,
  RevealResultDto,
  SketchResultDto,
  StructureDto,
  StructurePreviewDto,
} from './climb.dto.js';
import {
  extractHttpErrorPayload,
  normalizeHttpError,
} from '../http/http-error.js';
import { createLatestRequestRunner } from '../http/latest-request.js';
import { ShellStore } from '../shell/shell.store.js';
import { UrlHashService } from '../shell/url-hash.service.js';

export type ClimbTab = 'stairs' | 'draw' | 'sketch';
export type DrawMode = 'memory' | 'structure';

@Injectable()
export class ClimbStore {
  private readonly api = inject(ClimbApi);
  private readonly shell = inject(ShellStore);
  private readonly urlHash = inject(UrlHashService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly loader = createLatestRequestRunner(this.destroyRef);

  public readonly data = signal<ClimbViewDto | null>(null);
  public readonly loading = signal(false);
  public readonly tab = signal<ClimbTab>('stairs');
  public readonly book = signal<string | null>(null);
  public readonly selected = signal<string | null>(null);
  public readonly mode = signal<DrawMode>('memory');
  public readonly error = signal<string | null>(null);

  public readonly bookData = computed<ClimbBookDto | null>(() => {
    const view = this.data();
    const current = this.book();
    if (!view || !current) return null;
    return view.books.find((b) => b.book === current) ?? null;
  });

  public readonly filteredConcepts = computed<ClimbConceptDto[]>(() => {
    const view = this.data();
    if (!view) return [];
    const b = this.bookData();
    const current = this.book();
    if (b && b.kind === 'topic') {
      return view.concepts.filter((c) =>
        b.concepts.some((x) => x.path === c.path),
      );
    }
    return view.concepts.filter(
      (c) => !current || (c.books ?? [c.book]).includes(current),
    );
  });

  public readonly selectedConcept = computed<ClimbConceptDto | null>(() => {
    const view = this.data();
    const sel = this.selected();
    if (!view || !sel) return null;
    return view.concepts.find((c) => c.path === sel) ?? null;
  });

  public readonly sketchTargets = computed<{ value: string; label: string }[]>(
    () => {
      const view = this.data();
      if (!view) return [];
      return [
        ...view.books.map((b) => ({ value: b.book, label: `Book: ${b.book}` })),
        ...view.concepts.map((c) => ({ value: c.path, label: c.title })),
      ];
    },
  );

  constructor() {
    const hashBook = this.urlHash.readParam('book');
    if (hashBook) this.book.set(hashBook);
    const hashNote = this.urlHash.readParam('note');
    if (hashNote) this.selected.set(hashNote);

    effect(() => {
      this.shell.refreshCount();
      void this.load();
    });
  }

  public load(): Promise<void> {
    return this.loader.run(this.api.getClimb(), {
      onStart: () => {
        this.loading.set(true);
        this.error.set(null);
      },
      onNext: (view) => {
        this.data.set(view);
        const bookNames = view.books.map((b) => b.book);
        const currentBook = this.book();
        const currentSel = this.selected();
        const matchedConcept = currentSel
          ? view.concepts.find((c) => c.path === currentSel)
          : undefined;
        const matchedBook = currentBook
          ? bookNames.find(
              (b) =>
                b === currentBook ||
                b.toLowerCase() === currentBook.toLowerCase(),
            )
          : undefined;
        if (matchedBook) {
          this.book.set(matchedBook);
        } else if (matchedConcept) {
          const conceptBooks = matchedConcept.books ?? [matchedConcept.book];
          const preferred = conceptBooks.find(
            (b): b is string => typeof b === 'string' && bookNames.includes(b),
          );
          this.book.set(preferred ?? bookNames[0] ?? null);
        } else {
          this.book.set(bookNames[0] ?? null);
        }
        if (!matchedConcept) {
          const list = this.filteredConcepts();
          this.selected.set(list[0]?.path ?? view.concepts[0]?.path ?? null);
        }
      },
      onError: (err) => {
        this.error.set(normalizeHttpError(err, 'Could not load climb'));
      },
      onFinally: () => {
        this.loading.set(false);
      },
    });
  }

  public setTab(tab: ClimbTab): void {
    this.tab.set(tab);
  }

  public setMode(mode: DrawMode): void {
    this.mode.set(mode);
  }

  public selectBook(book: string): void {
    this.book.set(book);
    const first = this.filteredConcepts()[0];
    if (first) this.selected.set(first.path);
  }

  public selectConcept(path: string): void {
    this.selected.set(path);
  }

  public addTopic(rawName: string): void {
    const name = rawName.trim();
    const view = this.data();
    if (!name || !view) return;
    if (!view.books.some((b) => b.book === name)) {
      const topic: ClimbBookDto = {
        book: name,
        kind: 'topic',
        concepts: [],
        candidates: view.concepts.map((c) => ({
          path: c.path,
          title: c.title,
        })),
        structure: null,
      };
      this.data.set({ ...view, books: [topic, ...view.books] });
    }
    this.book.set(name);
    this.mode.set('structure');
  }

  public async fetchStructure(book: string): Promise<StructureDto | null> {
    try {
      return await firstValueFrom(this.api.getStructure(book));
    } catch {
      return null;
    }
  }

  public postStructure(
    drawing: BoardDrawingDto,
    execute?: boolean,
    versions?: Record<string, string>,
  ): Promise<StructurePreviewDto> {
    return this.runMutation(
      this.api.postStructure({
        ...this.targetBody(),
        ...drawing,
        ...(execute ? { execute: true, versions } : {}),
      }),
    );
  }

  public async postReveal(
    drawing: BoardDrawingDto,
    idk: boolean,
  ): Promise<{ ok: boolean; data: RevealResultDto }> {
    try {
      const data = await firstValueFrom(
        this.api.postReveal({
          ...this.targetBody(),
          ...drawing,
          idk,
        }),
      );
      return { ok: true, data };
    } catch (err) {
      const payload = extractHttpErrorPayload<RevealResultDto>(err) ?? {
        id: '',
        attempted_at: '',
        revealed_at: '',
        structure: { groups: [], buildsOn: [] },
        marks: [],
        error: normalizeHttpError(err, 'Could not reveal'),
      };
      return { ok: false, data: payload };
    }
  }

  public postGenerate(
    id: string,
    marks: GenerateMarkInputDto[],
    execute?: boolean,
  ): Promise<GenerateResultDto> {
    return this.runMutation(
      this.api.postGenerate({
        id,
        marks,
        ...(execute ? { execute: true } : {}),
      }),
    );
  }

  public postSketch(
    target: string,
    png: string,
    execute?: boolean,
  ): Promise<SketchResultDto> {
    return this.runMutation(
      this.api.postSketch({
        target,
        png,
        ...(execute ? { execute: true } : {}),
      }),
    );
  }

  private targetBody(): ClimbTargetDto {
    const b = this.bookData();
    return b && b.kind === 'topic' ? { topic: b.book } : { book: this.book() };
  }

  private async runMutation<T extends { errors?: string[] }>(
    request$: Observable<T>,
  ): Promise<T> {
    try {
      return await firstValueFrom(request$);
    } catch (err) {
      const payload = extractHttpErrorPayload<T>(err);
      if (payload) return payload;
      return {
        errors: [normalizeHttpError(err, 'Request failed')],
      } as T;
    }
  }
}
