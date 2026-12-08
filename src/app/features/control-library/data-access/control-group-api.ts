import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { CreateControlGroupRequest } from '../models/control-group';

@Injectable({ providedIn: 'root' })
export class ControlGroupApi {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/dashboard/control-groups';

  create(request: CreateControlGroupRequest): Observable<string | null> {
    return this.http
      .post(this.url, request, { observe: 'response' })
      .pipe(map((response) => response.headers.get('Location')?.split('/').pop() || null));
  }

  delete(id: string): Observable<void> {
    return this.http.delete(`${this.url}/${encodeURIComponent(id)}`, { observe: 'response' }).pipe(map(() => undefined));
  }
}
