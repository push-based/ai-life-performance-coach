import type { DestroyRef } from '@angular/core';
import type { Observable, Subscription } from 'rxjs';

export interface LatestRequestHandlers<T> {
  onStart?: () => void;
  onNext: (value: T) => void;
  onError: (err: unknown) => void;
  onFinally?: () => void;
}

export interface LatestRequestRunner {
  run<T>(
    source$: Observable<T>,
    handlers: LatestRequestHandlers<T>,
  ): Promise<void>;
  cancel(): void;
}

export function createLatestRequestRunner(
  destroyRef: DestroyRef,
): LatestRequestRunner {
  let activeSub: Subscription | null = null;
  let activeResolve: (() => void) | null = null;
  let version = 0;

  const cancel = (): void => {
    version += 1;
    activeSub?.unsubscribe();
    activeSub = null;
    const resolve = activeResolve;
    activeResolve = null;
    resolve?.();
  };

  destroyRef.onDestroy(cancel);

  const run = <T>(
    source$: Observable<T>,
    handlers: LatestRequestHandlers<T>,
  ): Promise<void> => {
    cancel();
    const token = ++version;
    handlers.onStart?.();

    return new Promise<void>((resolve) => {
      let settled = false;
      const finish = (runFinally: boolean): void => {
        if (settled) return;
        settled = true;
        if (runFinally) {
          handlers.onFinally?.();
        }
        if (activeResolve === resolve) {
          activeResolve = null;
        }
        resolve();
      };
      activeResolve = () => finish(false);

      activeSub = source$.subscribe({
        next: (value) => {
          if (token !== version) return;
          handlers.onNext(value);
          activeSub = null;
          finish(true);
        },
        error: (err: unknown) => {
          if (token !== version) return;
          handlers.onError(err);
          activeSub = null;
          finish(true);
        },
        complete: () => {
          if (token !== version) return;
          activeSub = null;
          finish(true);
        },
      });
    });
  };

  return { run, cancel };
}
