import { DestroyRef, inject, Injectable, signal } from '@angular/core';

export interface DistillToast {
  text: string;
  kind: 'bold' | 'highlight' | 'clear' | 'done' | 'warn';
}

@Injectable()
export class ToastStore {
  private readonly destroyRef = inject(DestroyRef);
  private timer: ReturnType<typeof setTimeout> | null = null;

  public readonly toast = signal<DistillToast | null>(null);

  constructor() {
    this.destroyRef.onDestroy(() => this.clearTimer());
  }

  public show(
    text: string,
    kind: DistillToast['kind'],
    durationMs = 2600,
  ): void {
    this.toast.set({ text, kind });
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.toast.set(null);
      this.timer = null;
    }, durationMs);
  }

  public dismiss(): void {
    this.clearTimer();
    this.toast.set(null);
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
