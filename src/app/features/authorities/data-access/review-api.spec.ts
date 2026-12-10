import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ReviewApi } from './review-api';

describe('ReviewApi', () => {
  let api: ReviewApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ReviewApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('puts the review of a requirement and completes on 204', () => {
    let completed = false;
    api.review('requirement', 'id 1', { status: 'APPROVED', comment: 'Checked against the source.' }).subscribe({ complete: () => (completed = true) });

    const call = http.expectOne('/api/dashboard/requirements/id%201/review');
    expect(call.request.method).toBe('PUT');
    expect(call.request.body).toEqual({ status: 'APPROVED', comment: 'Checked against the source.' });
    call.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('puts the review of a mapping', () => {
    api.review('mapping', 'm-1', { status: 'PENDING', comment: null }).subscribe();

    const call = http.expectOne('/api/dashboard/mappings/m-1/review');
    expect(call.request.method).toBe('PUT');
    expect(call.request.body).toEqual({ status: 'PENDING', comment: null });
    call.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('passes a 409 to the caller', () => {
    let status: number | undefined;
    api.review('mapping', 'm-1', { status: 'APPROVED', comment: null }).subscribe({ error: (error) => (status = error.status) });

    http
      .expectOne('/api/dashboard/mappings/m-1/review')
      .flush({ status: 409, detail: 'Mapping m-1 needs an approved requirement and control. Approve them first.' }, { status: 409, statusText: 'Conflict' });

    expect(status).toBe(409);
  });
});
