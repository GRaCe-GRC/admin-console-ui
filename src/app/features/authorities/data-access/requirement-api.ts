import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { CreateRequirementRequest, UpdateRequirementRequest } from '../models/requirement';

@Injectable({ providedIn: 'root' })
export class RequirementApi {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/dashboard/requirements';

  create(request: CreateRequirementRequest): Observable<string | null> {
    return this.http
      .post(this.url, request, { observe: 'response' })
      .pipe(map((response) => response.headers.get('Location')?.split('/').pop() || null));
  }

  update(id: string, request: UpdateRequirementRequest): Observable<void> {
    return this.http.put(`${this.url}/${encodeURIComponent(id)}`, request, { observe: 'response' }).pipe(map(() => undefined));
  }

  delete(id: string): Observable<void> {
    return this.http.delete(`${this.url}/${encodeURIComponent(id)}`, { observe: 'response' }).pipe(map(() => undefined));
  }
}
