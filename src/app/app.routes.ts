import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'authorities' },
  {
    path: 'authorities',
    loadChildren: () => import('./features/authorities/authorities.routes').then((m) => m.authoritiesRoutes),
  },
  {
    path: 'control-library',
    loadChildren: () => import('./features/control-library/control-library.routes').then((m) => m.controlLibraryRoutes),
  },
  {
    path: 'controls',
    loadChildren: () => import('./features/control-library/control-library.routes').then((m) => m.controlRoutes),
  },
  {
    path: 'review',
    loadChildren: () => import('./features/review/review.routes').then((m) => m.reviewRoutes),
  },
  {
    path: 'frameworks',
    loadChildren: () => import('./features/authorities/authorities.routes').then((m) => m.frameworksRoutes),
  },
  {
    path: 'files',
    loadChildren: () => import('./features/authorities/authorities.routes').then((m) => m.filesRoutes),
  },
];
