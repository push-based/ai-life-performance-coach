import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import type { DistillMarkOp } from '@ai-coach/vault-view-util';
import { firstValueFrom } from 'rxjs';
import { GraphApi } from './graph.api.js';
import { GraphDataStore } from './graph-data.store.js';
import type { BookPageDto } from './graph.dto.js';
import { GraphFilterStore } from './graph-filter.store.js';
import {
  extractHttpErrorPayload,
  normalizeHttpError,
} from '../http/http-error.js';
import { ToastStore } from './toast.store.js';

export interface SelectedPageRef {
  chapterId: string;
  page: number;
}

@Injectable()
export class DistillStore {
  private readonly api = inject(GraphApi);
  private readonly data = inject(GraphDataStore);
  private readonly filters = inject(GraphFilterStore);
  private readonly toast = inject(ToastStore);

  public readonly selectedPage = signal<SelectedPageRef | null>(null);
  public readonly focusPage = signal<SelectedPageRef | null>(null);
  public readonly pageCache = signal<ReadonlyMap<string, BookPageDto>>(
    new Map(),
  );

  public pageKey(chapterId: string, page: number): string {
    return `${chapterId}#${page}`;
  }

  public cachedPage(chapterId: string, page: number): BookPageDto | null {
    return this.pageCache().get(this.pageKey(chapterId, page)) ?? null;
  }

  public selectPage(chapterId: string, page: number): void {
    this.filters.ensureChapterOpen(chapterId);
    this.filters.select(chapterId);
    this.selectedPage.set({ chapterId, page });
  }

  public clearSelectedPage(): void {
    this.selectedPage.set(null);
  }

  public openFocus(chapterId: string, page: number): void {
    this.focusPage.set({ chapterId, page });
  }

  public closeFocus(): void {
    const f = this.focusPage();
    if (!f) return;
    this.focusPage.set(null);
    this.selectPage(f.chapterId, f.page);
  }

  public stepSelectedPage(dir: 1 | -1): void {
    const cur = this.selectedPage();
    if (!cur) return;
    const next = this.adjacentPage(cur.chapterId, cur.page, dir);
    if (next) this.selectPage(next.chapterId, next.page);
  }

  public stepFocusPage(dir: 1 | -1): void {
    const cur = this.focusPage();
    if (!cur) return;
    const next = this.adjacentPage(cur.chapterId, cur.page, dir);
    if (next) this.focusPage.set(next);
  }

  public adjacentPage(
    chapterId: string,
    page: number,
    dir: 1 | -1,
  ): SelectedPageRef | null {
    const chapter = this.data.byId().get(chapterId);
    const pages = chapter?.distill?.pages ?? [];
    const idx = pages.findIndex((p) => p.page === page) + dir;
    if (idx >= 0 && idx < pages.length) {
      return { chapterId, page: pages[idx].page };
    }
    if (!chapter?.book) return null;
    const chapters = this.data.chaptersByBook().get(chapter.book) ?? [];
    const ci = chapters.findIndex((c) => c.id === chapterId) + dir;
    const nextChapter = chapters[ci];
    const nextPages = nextChapter?.distill?.pages ?? [];
    if (!nextChapter || !nextPages.length) return null;
    return {
      chapterId: nextChapter.id,
      page: dir > 0 ? nextPages[0].page : nextPages[nextPages.length - 1].page,
    };
  }

  public async loadPage(
    chapterId: string,
    page: number,
    force = false,
  ): Promise<BookPageDto | null> {
    const key = this.pageKey(chapterId, page);
    if (!force) {
      const existing = this.pageCache().get(key);
      if (existing) return existing;
    }
    try {
      const data = await firstValueFrom(this.api.getPage(chapterId, page));
      this.pageCache.update((map) => {
        const next = new Map(map);
        next.set(key, data);
        return next;
      });
      return data;
    } catch {
      return null;
    }
  }

  public async markPassage(
    chapterId: string,
    page: number,
    start: number,
    end: number,
    mark: DistillMarkOp,
  ): Promise<boolean> {
    const cached = this.cachedPage(chapterId, page);
    if (!cached) return false;
    try {
      const res = await firstValueFrom(
        this.api.markPassage({
          note: chapterId,
          page,
          start,
          end,
          mark,
          base: cached.text,
        }),
      );
      this.updateCachedPageText(chapterId, page, res.text);
      this.toast.show(
        mark === 'clear'
          ? 'Marks cleared'
          : mark === 'bold'
            ? 'Bolded'
            : 'Highlighted',
        mark,
      );
      await this.data.load();
      return true;
    } catch (err) {
      return this.handleDistillError(chapterId, page, err);
    }
  }

  public async savePageSummary(
    chapterId: string,
    page: number,
    text: string,
  ): Promise<boolean> {
    const cached = this.cachedPage(chapterId, page);
    try {
      const res = await firstValueFrom(
        this.api.saveSummary({
          note: chapterId,
          page,
          text,
          base: cached?.text,
        }),
      );
      this.updateCachedPageText(chapterId, page, res.text);
      this.toast.show(
        text.trim() ? 'Page summary saved' : 'Page summary removed',
        'done',
      );
      await this.data.load();
      return true;
    } catch (err) {
      return this.handleDistillError(chapterId, page, err);
    }
  }

  public async saveChapterSummary(
    chapterId: string,
    text: string,
  ): Promise<boolean> {
    try {
      await firstValueFrom(
        this.api.saveSummary({
          note: chapterId,
          page: null,
          text,
        }),
      );
      const trimmed = text.trim() || null;
      this.pageCache.update((map) => {
        const next = new Map(map);
        for (const [k, v] of next) {
          if (k.startsWith(`${chapterId}#`)) {
            next.set(k, { ...v, chapterSummary: trimmed });
          }
        }
        return next;
      });
      this.toast.show(
        trimmed
          ? 'Chapter summary saved — chapter complete'
          : 'Chapter summary removed',
        'done',
      );
      await this.data.load();
      return true;
    } catch (err) {
      this.toast.show(normalizeHttpError(err, 'Could not save'), 'warn');
      return false;
    }
  }

  private updateCachedPageText(
    chapterId: string,
    page: number,
    text: string,
  ): void {
    const key = this.pageKey(chapterId, page);
    this.pageCache.update((map) => {
      const existing = map.get(key);
      if (!existing) return map;
      const next = new Map(map);
      next.set(key, { ...existing, text });
      return next;
    });
  }

  private async handleDistillError(
    chapterId: string,
    page: number,
    err: unknown,
  ): Promise<boolean> {
    if (err instanceof HttpErrorResponse && err.status === 409) {
      const payload = extractHttpErrorPayload<{ text?: string }>(err);
      if (payload?.text !== undefined) {
        this.updateCachedPageText(chapterId, page, payload.text);
        this.toast.show(
          'The page changed in Obsidian — showing the latest',
          'warn',
        );
        await this.data.load();
        return false;
      }
    }
    this.toast.show(normalizeHttpError(err, 'Could not save'), 'warn');
    return false;
  }
}
