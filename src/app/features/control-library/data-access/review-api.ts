import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ReviewRequest } from '../../../shared/review/review-status';

type Kind = 'control' | 'mapping';

const PATHS: Record<Kind, string> = { control: 'controls', mapping: 'mappings' };

@Injectable({ providedIn: 'root' })
export class ReviewApi {
  private readonly http = inject(HttpClient);

  review(kind: Kind, id: string, request: ReviewRequest): Observable<void> {
    return this.http
      .put(`/api/dashboard/${PATHS[kind]}/${encodeURIComponent(id)}/review`, request, { observe: 'response' })
      .pipe(map(() => undefined));
  }
}
