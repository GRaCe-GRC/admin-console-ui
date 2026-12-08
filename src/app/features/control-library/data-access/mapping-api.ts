import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { CreateMappingRequest, UpdateMappingRequest } from '../models/mapping';

@Injectable({ providedIn: 'root' })
export class MappingApi {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/dashboard/mappings';

  create(request: CreateMappingRequest): Observable<void> {
    return this.http.post(this.url, request, { observe: 'response' }).pipe(map(() => undefined));
  }

  update(id: string, request: UpdateMappingRequest): Observable<void> {
    return this.http.put(`${this.url}/${encodeURIComponent(id)}`, request, { observe: 'response' }).pipe(map(() => undefined));
  }

  delete(id: string): Observable<void> {
    return this.http.delete(`${this.url}/${encodeURIComponent(id)}`, { observe: 'response' }).pipe(map(() => undefined));
  }
}
