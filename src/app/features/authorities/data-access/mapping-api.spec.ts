import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CreateMappingRequest } from '../models/mapping';
import { MappingApi } from './mapping-api';

describe('MappingApi', () => {
  let api: MappingApi;
  let http: HttpTestingController;

  const id = '9d8c7b6a-0000-4000-8000-000000000001';
  const request: CreateMappingRequest = {
    requirementId: '1a2b3c4d-0000-4000-8000-000000000001',
    controlId: '2b3c4d5e-0000-4000-8000-000000000001',
    rationale: 'Covers the requirement',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(MappingApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('posts the new mapping and completes on 201 with an empty body', () => {
    let completed = false;
    api.create(request).subscribe({ complete: () => (completed = true) });

    const call = http.expectOne('/api/dashboard/mappings');
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toEqual(request);
    call.flush(null, { status: 201, statusText: 'Created' });

    expect(completed).toBe(true);
  });

  it('passes an existing pair to the caller', () => {
    let status: number | undefined;
    api.create(request).subscribe({ error: (error) => (status = error.status) });

    http
      .expectOne('/api/dashboard/mappings')
      .flush({ status: 409, detail: 'The requirement is already mapped to the control' }, { status: 409, statusText: 'Conflict' });

    expect(status).toBe(409);
  });

  it('puts the rationale and completes on 204', () => {
    let completed = false;
    api.update(id, { rationale: null }).subscribe({ complete: () => (completed = true) });

    const call = http.expectOne(`/api/dashboard/mappings/${id}`);
    expect(call.request.method).toBe('PUT');
    expect(call.request.body).toEqual({ rationale: null });
    call.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('passes update errors to the caller', () => {
    let status: number | undefined;
    api.update(id, { rationale: 'Covers it' }).subscribe({ error: (error) => (status = error.status) });

    http.expectOne(`/api/dashboard/mappings/${id}`).flush({ status: 404 }, { status: 404, statusText: 'Not Found' });

    expect(status).toBe(404);
  });

  it('deletes the mapping and completes on 204', () => {
    let completed = false;
    api.delete(id).subscribe({ complete: () => (completed = true) });

    const call = http.expectOne(`/api/dashboard/mappings/${id}`);
    expect(call.request.method).toBe('DELETE');
    call.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('passes an unknown mapping to the caller', () => {
    let status: number | undefined;
    api.delete(id).subscribe({ error: (error) => (status = error.status) });

    http.expectOne(`/api/dashboard/mappings/${id}`).flush({ status: 404 }, { status: 404, statusText: 'Not Found' });

    expect(status).toBe(404);
  });
});
