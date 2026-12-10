import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReviewStatus } from '../../../core/dashboard/dashboard';
import { ReviewDecision } from '../review-status';
import { ReviewActions } from './review-actions';

describe('ReviewActions', () => {
  let fixture: ComponentFixture<ReviewActions>;
  let element: HTMLElement;
  let decisions: ReviewDecision[];

  function render(status: ReviewStatus, reopen = true): void {
    fixture = TestBed.createComponent(ReviewActions);
    element = fixture.nativeElement as HTMLElement;
    decisions = [];
    fixture.componentInstance.review.subscribe((decision) => decisions.push(decision));
    fixture.componentRef.setInput('status', status);
    fixture.componentRef.setInput('label', 'AC-2');
    fixture.componentRef.setInput('reopen', reopen);
    fixture.detectChanges();
  }

  function button(testId: string): HTMLButtonElement | null {
    return element.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
  }

  it('offers Approve and Reject on a pending item, named after it', () => {
    render('PENDING');

    expect(button('review-approve')?.getAttribute('aria-label')).toBe('Approve AC-2');
    expect(button('review-reject')?.getAttribute('aria-label')).toBe('Reject AC-2');
    expect(button('review-reopen')).toBeNull();

    button('review-approve')!.click();
    button('review-reject')!.click();

    expect(decisions).toEqual(['APPROVED', 'REJECTED']);
  });

  it('offers Reopen once an item is approved or rejected', () => {
    for (const status of ['APPROVED', 'REJECTED'] as const) {
      render(status);

      expect(button('review-approve')).toBeNull();
      expect(button('review-reopen')?.getAttribute('aria-label')).toBe('Reopen AC-2');
      button('review-reopen')!.click();
      expect(decisions).toEqual(['PENDING']);
    }
  });

  it('can leave Reopen out, for lists', () => {
    render('APPROVED', false);

    expect(element.querySelector('[data-testid="review-actions"]')).toBeNull();
  });

  it('offers nothing for a status it does not know', () => {
    render('UNKNOWN');

    expect(element.querySelector('[data-testid="review-actions"]')).toBeNull();
  });
});
