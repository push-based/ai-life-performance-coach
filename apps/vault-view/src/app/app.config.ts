import {
  type ApplicationConfig,
  inject,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { vaultTokenInterceptor } from '@ai-coach/vault-view-data-access';
import { OBSIDIAN_OPENER, type ObsidianOpener } from '@ai-coach/vault-view-ui';
import { appRoutes } from './app.routes.js';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(appRoutes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([vaultTokenInterceptor])),
    {
      provide: OBSIDIAN_OPENER,
      useFactory: (): ObsidianOpener => {
        const http = inject(HttpClient);
        return async (notePath: string, obsidianHref: string) => {
          try {
            const res = await firstValueFrom(
              http.post<{ opened: boolean; error?: string }>(
                '/api/open-obsidian',
                { note: notePath },
              ),
            );
            if (res.opened) return { ok: true };
            return { ok: false, error: res.error };
          } catch {
            globalThis.location?.assign(obsidianHref);
            return { ok: true };
          }
        };
      },
    },
  ],
};
