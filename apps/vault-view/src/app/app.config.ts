import {
  type ApplicationConfig,
  inject,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ObsidianApi,
  vaultTokenInterceptor,
} from '@ai-coach/vault-view-data-access';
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
        const obsidian = inject(ObsidianApi);
        return (notePath, obsidianHref) =>
          obsidian.open(notePath, obsidianHref);
      },
    },
  ],
};
