import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { CreateAuthorityRequest, UpdateAuthorityRequest } from '../models/authority';

@Injectable({ providedIn: 'root' })
export class AuthorityApi {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/dashboard/authorities';

  create(request: CreateAuthorityRequest): Observable<void> {
    return this.http.post(this.url, request, { observe: 'response' }).pipe(map(() => undefined));
  }

  update(id: string, request: UpdateAuthorityRequest): Observable<void> {
    return this.http.put(`${this.url}/${encodeURIComponent(id)}`, request, { observe: 'response' }).pipe(map(() => undefined));
  }

  delete(id: string): Observable<void> {
    return this.http.delete(`${this.url}/${encodeURIComponent(id)}`, { observe: 'response' }).pipe(map(() => undefined));
  }
}
