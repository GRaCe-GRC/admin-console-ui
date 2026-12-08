import { Routes } from '@angular/router';
import { ControlLibraryPage } from './pages/control-library-page/control-library-page';

export const controlLibraryRoutes: Routes = [
  { path: '', component: ControlLibraryPage },
  { path: ':groupId', component: ControlLibraryPage },
];
