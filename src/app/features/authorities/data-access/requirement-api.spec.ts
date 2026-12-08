import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CreateRequirementRequest } from '../models/requirement';
import { RequirementApi } from './requirement-api';

describe('RequirementApi', () => {
  let api: RequirementApi;
  let http: HttpTestingController;

  const id = '1a2b3c4d-0000-4000-8000-000000000001';
  const request: CreateRequirementRequest = {
    fileId: '5e4d3c2b-0000-4000-8000-000000000001',
    parentRequirementId: '0a1b2c3d-0000-4000-8000-000000000009',
    provisionRef: 'Art. 5(2)',
    heading: 'Governance',
    text: 'Financial entities shall...',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(RequirementApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('posts the new requirement and returns the id from the Location header', () => {
    let created: string | null | undefined;
    api.create(request).subscribe((value) => (created = value));

    const call = http.expectOne('/api/dashboard/requirements');
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toEqual(request);
    call.flush(null, { status: 201, statusText: 'Created', headers: { Location: `/api/dashboard/requirements/${id}` } });

    expect(created).toBe(id);
  });

  it('returns null when the answer has no Location header', () => {
    let created: string | null | undefined;
    api.create(request).subscribe((value) => (created = value));

    http.expectOne('/api/dashboard/requirements').flush(null, { status: 201, statusText: 'Created' });

    expect(created).toBeNull();
  });

  it('passes a duplicate provision to the caller', () => {
    let status: number | undefined;
    api.create(request).subscribe({ error: (error) => (status = error.status) });

    http
      .expectOne('/api/dashboard/requirements')
      .flush({ status: 409, detail: 'Provision Art. 5(2) already exists' }, { status: 409, statusText: 'Conflict' });

    expect(status).toBe(409);
  });

  it('puts the provision, heading and text, sending cleared fields as null, and completes on 204', () => {
    let completed = false;
    const update = { provisionRef: 'Art. 5(2)', heading: null, text: null };
    api.update(id, update).subscribe({ complete: () => (completed = true) });

    const call = http.expectOne(`/api/dashboard/requirements/${id}`);
    expect(call.request.method).toBe('PUT');
    expect(call.request.body).toEqual(update);
    call.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('passes update errors to the caller', () => {
    let status: number | undefined;
    api.update(id, { provisionRef: 'Art. 5(1)', heading: null, text: null }).subscribe({ error: (error) => (status = error.status) });

    http
      .expectOne(`/api/dashboard/requirements/${id}`)
      .flush({ status: 409, detail: "Provision 'Art. 5(1)' already exists in file" }, { status: 409, statusText: 'Conflict' });

    expect(status).toBe(409);
  });

  it('deletes the requirement and completes on 204', () => {
    let completed = false;
    api.delete(id).subscribe({ complete: () => (completed = true) });

    const call = http.expectOne(`/api/dashboard/requirements/${id}`);
    expect(call.request.method).toBe('DELETE');
    call.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('passes a requirement that still has children to the caller', () => {
    let status: number | undefined;
    api.delete(id).subscribe({ error: (error) => (status = error.status) });

    http
      .expectOne(`/api/dashboard/requirements/${id}`)
      .flush({ status: 409, detail: `Requirement ${id} has child requirements. Delete them first.` }, { status: 409, statusText: 'Conflict' });

    expect(status).toBe(409);
  });
});
