import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CreateControlRequest } from '../models/control';
import { ControlApi } from './control-api';

describe('ControlApi', () => {
  let api: ControlApi;
  let http: HttpTestingController;

  const id = '9d8c7b6a-0000-4000-8000-000000000001';
  const request: CreateControlRequest = {
    groupId: '6c5b4a39-0000-4000-8000-000000000001',
    parentControlId: null,
    controlRef: 'AC-2',
    title: 'Account Management',
    statement: 'Manage system accounts.',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ControlApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('posts the new control and completes on 201 with an empty body', () => {
    let completed = false;
    api.create(request).subscribe({ complete: () => (completed = true) });

    const call = http.expectOne('/api/dashboard/controls');
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toEqual(request);
    call.flush(null, { status: 201, statusText: 'Created' });

    expect(completed).toBe(true);
  });

  it('passes a duplicate reference to the caller', () => {
    let status: number | undefined;
    api.create(request).subscribe({ error: (error) => (status = error.status) });

    http.expectOne('/api/dashboard/controls').flush({ status: 409 }, { status: 409, statusText: 'Conflict' });

    expect(status).toBe(409);
  });

  it('puts every field of the edit and completes on 204', () => {
    let completed = false;
    api.update(id, request).subscribe({ complete: () => (completed = true) });

    const call = http.expectOne(`/api/dashboard/controls/${id}`);
    expect(call.request.method).toBe('PUT');
    expect(call.request.body).toEqual(request);
    call.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('passes a parent loop to the caller', () => {
    let status: number | undefined;
    api.update(id, request).subscribe({ error: (error) => (status = error.status) });

    http.expectOne(`/api/dashboard/controls/${id}`).flush({ status: 400 }, { status: 400, statusText: 'Bad Request' });

    expect(status).toBe(400);
  });

  it('deletes the control and completes on 204', () => {
    let completed = false;
    api.delete(id).subscribe({ complete: () => (completed = true) });

    const call = http.expectOne(`/api/dashboard/controls/${id}`);
    expect(call.request.method).toBe('DELETE');
    call.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('passes a control that still has enhancements to the caller', () => {
    let status: number | undefined;
    api.delete(id).subscribe({ error: (error) => (status = error.status) });

    http.expectOne(`/api/dashboard/controls/${id}`).flush({ status: 409 }, { status: 409, statusText: 'Conflict' });

    expect(status).toBe(409);
  });
});
