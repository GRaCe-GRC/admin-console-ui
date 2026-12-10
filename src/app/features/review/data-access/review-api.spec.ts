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

  it('puts the review of a requirement, a control or a mapping and completes on 204', () => {
    let completed = 0;
    api.review('requirement', 'r 1', { status: 'APPROVED', comment: 'Matches the source.' }).subscribe({ complete: () => completed++ });
    api.review('control', 'c-1', { status: 'REJECTED', comment: null }).subscribe({ complete: () => completed++ });
    api.review('mapping', 'm-1', { status: 'APPROVED', comment: null }).subscribe({ complete: () => completed++ });

    const requirement = http.expectOne('/api/dashboard/requirements/r%201/review');
    expect(requirement.request.method).toBe('PUT');
    expect(requirement.request.body).toEqual({ status: 'APPROVED', comment: 'Matches the source.' });
    requirement.flush(null, { status: 204, statusText: 'No Content' });
    const control = http.expectOne('/api/dashboard/controls/c-1/review');
    expect(control.request.body).toEqual({ status: 'REJECTED', comment: null });
    control.flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne('/api/dashboard/mappings/m-1/review').flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(3);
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
