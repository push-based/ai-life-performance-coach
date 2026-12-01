import { DOCUMENT } from '@angular/common';
import { effect, inject, Injectable, signal } from '@angular/core';
import {
  hasPresentQuery,
  readStoredTheme,
  resolveInitialTheme,
  writeStoredTheme,
  type ThemeMode,
} from '@ai-coach/vault-view-util';

@Injectable({ providedIn: 'root' })
export class ShellStore {
  private readonly doc = inject(DOCUMENT);
  private readonly search = this.doc.defaultView?.location?.search ?? '';
  private readonly storage = this.doc.defaultView?.localStorage;

  public readonly theme = signal<ThemeMode>(
    resolveInitialTheme(this.search, readStoredTheme(this.storage)),
  );
  public readonly present = signal<boolean>(hasPresentQuery(this.search));
  public readonly refreshCount = signal(0);

  constructor() {
    effect(() => {
      const mode = this.theme();
      if (this.doc.documentElement) {
        this.doc.documentElement.dataset['theme'] = mode;
      }
    });
    effect(() => {
      const active = this.present();
      if (this.doc.body) {
        this.doc.body.classList.toggle('present', active);
      }
    });
  }

  public setTheme(mode: ThemeMode, persist = true): void {
    this.theme.set(mode);
    if (persist) writeStoredTheme(mode, this.storage);
  }

  public toggleTheme(): void {
    this.setTheme(this.theme() === 'dark' ? 'light' : 'dark', true);
  }

  public setPresent(active: boolean): void {
    this.present.set(active);
  }

  public togglePresent(): void {
    this.present.update((active) => !active);
  }

  public triggerRefresh(): void {
    this.refreshCount.update((c) => c + 1);
  }
}
