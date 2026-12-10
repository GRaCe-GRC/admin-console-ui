import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { CURRENT_USER } from '../../auth/current-user';
import { LogoMark } from '../logo-mark/logo-mark';

const LIBRARY_PATHS = ['/control-library', '/controls/'];
const REVIEW_PATH = '/review';

@Component({
  selector: 'app-header',
  imports: [LogoMark, RouterLink],
  templateUrl: './app-header.html',
  styleUrl: './app-header.scss',
})
export class AppHeader {
  private readonly router = inject(Router);

  protected readonly user = CURRENT_USER;
  protected readonly section = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.sectionOf(this.router.url)),
    ),
    { initialValue: this.sectionOf(this.router.url) },
  );

  private sectionOf(url: string): 'regulatory' | 'library' | 'review' {
    if (url === REVIEW_PATH || url.startsWith(`${REVIEW_PATH}/`) || url.startsWith(`${REVIEW_PATH}?`)) {
      return 'review';
    }
    return LIBRARY_PATHS.some((path) => url.startsWith(path)) ? 'library' : 'regulatory';
  }
}
