import type { Routes } from '@angular/router';

export const appRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('@ai-coach/vault-view-feat-graph').then(
        (m) => m.GraphFeatureComponent,
      ),
  },
  {
    path: 'plans',
    loadComponent: () =>
      import('@ai-coach/vault-view-feat-plans').then(
        (m) => m.PlansFeatureComponent,
      ),
  },
  {
    path: 'climb',
    loadComponent: () =>
      import('@ai-coach/vault-view-feat-climb').then(
        (m) => m.ClimbFeatureComponent,
      ),
  },
  {
    path: 'raw',
    loadComponent: () =>
      import('@ai-coach/vault-view-feat-raw').then(
        (m) => m.RawFeatureComponent,
      ),
  },
  { path: '**', redirectTo: '' },
];
