import type { Routes } from '@angular/router';

export const appRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('@askesis/vault-view-feat-graph').then(
        (m) => m.GraphFeatureComponent,
      ),
  },
  {
    path: 'plans',
    loadComponent: () =>
      import('@askesis/vault-view-feat-plans').then(
        (m) => m.PlansFeatureComponent,
      ),
  },
  {
    path: 'climb',
    loadComponent: () =>
      import('@askesis/vault-view-feat-climb').then(
        (m) => m.ClimbFeatureComponent,
      ),
  },
  {
    path: 'raw',
    loadComponent: () =>
      import('@askesis/vault-view-feat-raw').then((m) => m.RawFeatureComponent),
  },
  {
    path: 'learning',
    loadComponent: () =>
      import('@askesis/vault-view-feat-learning').then(
        (m) => m.LearningFeatureComponent,
      ),
  },
  {
    path: 'reading',
    loadComponent: () =>
      import('@askesis/vault-view-feat-reading').then(
        (m) => m.ReadingFeatureComponent,
      ),
  },
  { path: '**', redirectTo: '' },
];
