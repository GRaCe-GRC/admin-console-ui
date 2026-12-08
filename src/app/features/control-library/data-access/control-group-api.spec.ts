import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CreateControlGroupRequest } from '../models/control-group';
import { ControlGroupApi } from './control-group-api';

describe('ControlGroupApi', () => {
  let api: ControlGroupApi;
  let http: HttpTestingController;

  const id = '6c5b4a39-0000-4000-8000-000000000001';
  const request: CreateControlGroupRequest = { parentGroupId: null, groupRef: 'AC', title: 'Access Control' };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ControlGroupApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('posts the new group and returns its id from the Location header', () => {
    let created: string | null | undefined;
    api.create(request).subscribe((value) => (created = value));

    const call = http.expectOne('/api/dashboard/control-groups');
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toEqual(request);
    call.flush(null, { status: 201, statusText: 'Created', headers: { Location: `/api/dashboard/control-groups/${id}` } });

    expect(created).toBe(id);
  });

  it('returns null when the response has no Location header', () => {
    let created: string | null | undefined;
    api.create(request).subscribe((value) => (created = value));

    http.expectOne('/api/dashboard/control-groups').flush(null, { status: 201, statusText: 'Created' });

    expect(created).toBeNull();
  });

  it('passes a duplicate reference to the caller', () => {
    let status: number | undefined;
    api.create(request).subscribe({ error: (error) => (status = error.status) });

    http.expectOne('/api/dashboard/control-groups').flush({ status: 409 }, { status: 409, statusText: 'Conflict' });

    expect(status).toBe(409);
  });

  it('puts every field of the edit and completes on 204', () => {
    let completed = false;
    api.update(id, request).subscribe({ complete: () => (completed = true) });

    const call = http.expectOne(`/api/dashboard/control-groups/${id}`);
    expect(call.request.method).toBe('PUT');
    expect(call.request.body).toEqual(request);
    call.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('passes a parent loop to the caller', () => {
    let status: number | undefined;
    api.update(id, request).subscribe({ error: (error) => (status = error.status) });

    http.expectOne(`/api/dashboard/control-groups/${id}`).flush({ status: 400 }, { status: 400, statusText: 'Bad Request' });

    expect(status).toBe(400);
  });

  it('deletes the group and completes on 204', () => {
    let completed = false;
    api.delete(id).subscribe({ complete: () => (completed = true) });

    const call = http.expectOne(`/api/dashboard/control-groups/${id}`);
    expect(call.request.method).toBe('DELETE');
    call.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('passes a group that still has children to the caller', () => {
    let status: number | undefined;
    api.delete(id).subscribe({ error: (error) => (status = error.status) });

    http.expectOne(`/api/dashboard/control-groups/${id}`).flush({ status: 409 }, { status: 409, statusText: 'Conflict' });

    expect(status).toBe(409);
  });
});
