import { HttpClient, HttpEvent, HttpEventType, HttpUploadProgressEvent } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, filter, map } from 'rxjs';
import { CreateFileRequest, UpdateFileRequest } from '../models/file';

@Injectable({ providedIn: 'root' })
export class FileApi {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/dashboard/files';

  create(request: CreateFileRequest): Observable<void> {
    return this.http.post(this.url, request, { observe: 'response' }).pipe(map(() => undefined));
  }

  update(id: string, request: UpdateFileRequest): Observable<void> {
    return this.http.put(`${this.url}/${encodeURIComponent(id)}`, request, { observe: 'response' }).pipe(map(() => undefined));
  }

  delete(id: string): Observable<void> {
    return this.http.delete(`${this.url}/${encodeURIComponent(id)}`, { observe: 'response' }).pipe(map(() => undefined));
  }

  upload(id: string, file: File): Observable<number> {
    const body = new FormData();
    body.append('file', file, file.name);
    return this.http
      .post(`${this.url}/${encodeURIComponent(id)}/content`, body, { observe: 'events', reportProgress: true })
      .pipe(
        filter((event: HttpEvent<unknown>): event is HttpUploadProgressEvent => event.type === HttpEventType.UploadProgress),
        map((event) => (event.total ? Math.min(100, Math.round((100 * event.loaded) / event.total)) : 0)),
      );
  }
}
