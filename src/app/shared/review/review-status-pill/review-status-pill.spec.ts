import { TestBed } from '@angular/core/testing';
import { ReviewStatus } from '../../../core/dashboard/dashboard';
import { ReviewStatusPill } from './review-status-pill';

describe('ReviewStatusPill', () => {
  function render(status: ReviewStatus): HTMLElement {
    const fixture = TestBed.createComponent(ReviewStatusPill);
    fixture.componentRef.setInput('status', status);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('[data-testid="review-status"]')!;
  }

  it('shows a pending item as an amber Pending review pill', () => {
    const pill = render('PENDING');

    expect(pill.textContent?.trim()).toBe('Pending review');
    expect(pill.className).toBe('pill warn');
  });

  it('shows an approved item in green and a rejected one in red', () => {
    expect(render('APPROVED').className).toBe('pill ok');
    expect(render('APPROVED').textContent?.trim()).toBe('Approved');
    expect(render('REJECTED').className).toBe('pill danger');
    expect(render('REJECTED').textContent?.trim()).toBe('Rejected');
  });

  it('shows a status it does not know as Unknown', () => {
    const pill = render('UNKNOWN');

    expect(pill.textContent?.trim()).toBe('Unknown');
    expect(pill.className).toBe('pill off');
  });
});
