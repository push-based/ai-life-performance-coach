import type { Routes } from '@angular/router';

export const appRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('@ai-coach/vault-view-feat-graph').then(
        (m) => m.GraphPageComponent,
      ),
  },
  {
    path: 'plans',
    loadComponent: () =>
      import('@ai-coach/vault-view-feat-plans').then(
        (m) => m.PlansPageComponent,
      ),
  },
  {
    path: 'climb',
    loadComponent: () =>
      import('@ai-coach/vault-view-feat-climb').then(
        (m) => m.ClimbPageComponent,
      ),
  },
  { path: '**', redirectTo: '' },
];
