import { TestBed } from '@angular/core/testing';
import { DashboardReview } from '../../../core/dashboard/dashboard';
import { ReviewDetails } from './review-details';

describe('ReviewDetails', () => {
  const rejected: DashboardReview = {
    status: 'REJECTED',
    reviewedBy: 'admin-console',
    reviewedAt: '2026-12-10T09:30:00Z',
    reviewComment: 'The provision is quoted from the wrong version.',
  };

  function render(review: DashboardReview, compact = false): HTMLElement {
    const fixture = TestBed.createComponent(ReviewDetails);
    fixture.componentRef.setInput('review', review);
    fixture.componentRef.setInput('compact', compact);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function text(element: HTMLElement, testId: string): string | undefined {
    return element.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  it('shows who decided, when in UTC, and the comment', () => {
    const element = render(rejected);

    expect(text(element, 'review-by')).toBe('Rejected by admin-console on 10 Dec 2026, 09:30 UTC');
    expect(element.querySelector('time')?.getAttribute('datetime')).toBe('2026-12-10T09:30:00Z');
    expect(text(element, 'review-comment')).toBe('The provision is quoted from the wrong version.');
    expect(element.querySelector('.review')?.classList.contains('compact')).toBe(false);
  });

  it('leaves the comment out when the reviewer gave none', () => {
    const element = render({ ...rejected, status: 'APPROVED', reviewComment: null });

    expect(text(element, 'review-by')).toBe('Approved by admin-console on 10 Dec 2026, 09:30 UTC');
    expect(element.querySelector('[data-testid="review-comment"]')).toBeNull();
  });

  it('says when an item was sent back for review', () => {
    expect(text(render({ ...rejected, status: 'PENDING' }), 'review-by')).toContain('Sent back for review by admin-console');
  });

  it('says there is no review before the first decision', () => {
    const element = render({ status: 'APPROVED', reviewedBy: null, reviewedAt: null, reviewComment: null });

    expect(text(element, 'review-none')).toBe('No review recorded yet');
    expect(element.querySelector('[data-testid="review-by"]')).toBeNull();
  });

  it('can be shown in a compact form for rows', () => {
    expect(render(rejected, true).querySelector('.review')?.classList.contains('compact')).toBe(true);
  });
});
