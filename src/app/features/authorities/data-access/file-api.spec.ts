import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CreateFileRequest } from '../models/file';
import { FileApi } from './file-api';

describe('FileApi', () => {
  let api: FileApi;
  let http: HttpTestingController;

  const id = '5e4d3c2b-0000-4000-8000-000000000001';
  const request: CreateFileRequest = {
    frameworkId: '7a6b5c4d-0000-4000-8000-000000000001',
    title: 'DORA (EUR-Lex)',
    versionLabel: 'OJ L 333',
    publicationDate: '2022-12-27',
    sourceUrl: 'https://eur-lex.europa.eu/eli/reg/2022/2554/oj',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(FileApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('posts the new file and completes on 201 with an empty body', () => {
    let completed = false;
    api.create(request).subscribe({ complete: () => (completed = true) });

    const call = http.expectOne('/api/dashboard/files');
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toEqual(request);
    call.flush(null, { status: 201, statusText: 'Created' });

    expect(completed).toBe(true);
  });

  it('passes an unknown framework to the caller', () => {
    let status: number | undefined;
    api.create(request).subscribe({ error: (error) => (status = error.status) });

    http.expectOne('/api/dashboard/files').flush({ status: 404 }, { status: 404, statusText: 'Not Found' });

    expect(status).toBe(404);
  });

  it('puts every field of the file, sending cleared fields as null, and completes on 204', () => {
    let completed = false;
    const update = { title: 'DORA (EUR-Lex)', sourceUrl: null, versionLabel: null, publicationDate: null };
    api.update(id, update).subscribe({ complete: () => (completed = true) });

    const call = http.expectOne(`/api/dashboard/files/${id}`);
    expect(call.request.method).toBe('PUT');
    expect(call.request.body).toEqual(update);
    call.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('passes update errors to the caller', () => {
    let status: number | undefined;
    api.update(id, { title: '', sourceUrl: null, versionLabel: null, publicationDate: null }).subscribe({ error: (error) => (status = error.status) });

    http.expectOne(`/api/dashboard/files/${id}`).flush({ status: 400, errors: { title: 'must not be blank' } }, { status: 400, statusText: 'Bad Request' });

    expect(status).toBe(400);
  });

  it('deletes the file and completes on 204', () => {
    let completed = false;
    api.delete(id).subscribe({ complete: () => (completed = true) });

    const call = http.expectOne(`/api/dashboard/files/${id}`);
    expect(call.request.method).toBe('DELETE');
    call.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('passes a file that still has requirements to the caller', () => {
    let status: number | undefined;
    api.delete(id).subscribe({ error: (error) => (status = error.status) });

    http
      .expectOne(`/api/dashboard/files/${id}`)
      .flush({ status: 409, detail: `File ${id} has requirements. Delete them first.` }, { status: 409, statusText: 'Conflict' });

    expect(status).toBe(409);
  });
});
