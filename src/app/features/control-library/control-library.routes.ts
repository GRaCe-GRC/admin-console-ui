import { Routes } from '@angular/router';
import { ControlLibraryPage } from './pages/control-library-page/control-library-page';
import { ControlPage } from './pages/control-page/control-page';

export const controlLibraryRoutes: Routes = [
  { path: '', component: ControlLibraryPage },
  { path: ':groupId', component: ControlLibraryPage },
];

export const controlRoutes: Routes = [{ path: ':id', component: ControlPage }];
