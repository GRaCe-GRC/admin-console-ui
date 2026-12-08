import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { CreateControlRequest, UpdateControlRequest } from '../models/control';

@Injectable({ providedIn: 'root' })
export class ControlApi {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/dashboard/controls';

  create(request: CreateControlRequest): Observable<void> {
    return this.http.post(this.url, request, { observe: 'response' }).pipe(map(() => undefined));
  }

  update(id: string, request: UpdateControlRequest): Observable<void> {
    return this.http.put(`${this.url}/${encodeURIComponent(id)}`, request, { observe: 'response' }).pipe(map(() => undefined));
  }

  delete(id: string): Observable<void> {
    return this.http.delete(`${this.url}/${encodeURIComponent(id)}`, { observe: 'response' }).pipe(map(() => undefined));
  }
}
