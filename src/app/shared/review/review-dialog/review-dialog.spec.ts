import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReviewRequest, ReviewTarget } from '../review-status';
import { ReviewDialog } from './review-dialog';

describe('ReviewDialog', () => {
  const mapping: ReviewTarget = { kind: 'mapping', id: 'm-1', label: 'Art. 5(1) ↔ AC-2 Account Management', status: 'APPROVED' };

  let fixture: ComponentFixture<ReviewDialog>;
  let element: HTMLElement;
  let submitted: ReviewRequest[];
  let cancelled: number;

  function render(target: ReviewTarget | null = mapping, inputs: { submitting?: boolean; error?: string | null } = {}): void {
    fixture = TestBed.createComponent(ReviewDialog);
    element = fixture.nativeElement as HTMLElement;
    submitted = [];
    cancelled = 0;
    fixture.componentInstance.submitted.subscribe((request) => submitted.push(request));
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    fixture.componentRef.setInput('target', target);
    fixture.componentRef.setInput('submitting', inputs.submitting ?? false);
    fixture.componentRef.setInput('error', inputs.error ?? null);
    fixture.detectChanges();
  }

  function textarea(): HTMLTextAreaElement {
    return element.querySelector<HTMLTextAreaElement>('#review-comment')!;
  }

  function type(value: string): void {
    textarea().value = value;
    textarea().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function submit(): void {
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function text(testId: string): string | undefined {
    return element.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  function button(testId: string): HTMLButtonElement {
    return element.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)!;
  }

  it('titles the dialog with the action and names the item', () => {
    render();

    expect(element.querySelector('#review-title')?.textContent?.trim()).toBe('Approve mapping');
    expect(text('review-subject')).toBe('Art. 5(1) ↔ AC-2 Account Management');
    expect(text('review-submit')).toBe('Approve');
    expect(button('review-submit').classList.contains('primary')).toBe(true);
    expect(text('review-count')).toBe('0/2000');
  });

  it('uses a red Reject button for a rejection and Reopen to send an item back', () => {
    render({ ...mapping, kind: 'control', status: 'REJECTED' });

    expect(element.querySelector('#review-title')?.textContent?.trim()).toBe('Reject control');
    expect(button('review-submit').classList.contains('danger')).toBe(true);
    expect(button('review-submit').classList.contains('primary')).toBe(false);
    expect(element.querySelector('.band')?.classList.contains('REJECTED')).toBe(true);

    fixture.componentRef.setInput('target', { ...mapping, kind: 'requirement', status: 'PENDING' });
    fixture.detectChanges();

    expect(element.querySelector('#review-title')?.textContent?.trim()).toBe('Reopen requirement');
    expect(text('review-submit')).toBe('Reopen');
    expect(text('review-hint')).toBe('Reopening sends it back to the review queue.');
  });

  it('emits the target status with the trimmed comment', () => {
    render();
    type('  Both sides are approved. ');
    submit();

    expect(submitted).toEqual([{ status: 'APPROVED', comment: 'Both sides are approved.' }]);
  });

  it('sends no comment when it is left empty', () => {
    render({ ...mapping, status: 'REJECTED' });
    type('   ');
    submit();

    expect(submitted).toEqual([{ status: 'REJECTED', comment: null }]);
  });

  it('refuses a comment longer than 2000 characters', () => {
    render();
    type('x'.repeat(2001));

    expect(text('review-count')).toBe('2001/2000');
    expect(text('review-comment-error')).toBe('The comment can be at most 2000 characters.');
    expect(textarea().getAttribute('aria-invalid')).toBe('true');
    expect(button('review-submit').disabled).toBe(true);

    submit();
    expect(submitted).toEqual([]);

    type('x'.repeat(2000));
    expect(button('review-submit').disabled).toBe(false);
  });

  it('shows the server error and disables the button while submitting', () => {
    render(mapping, { submitting: true, error: 'Mapping m-1 needs an approved requirement and control. Approve them first.' });

    expect(text('review-error')).toBe('Mapping m-1 needs an approved requirement and control. Approve them first.');
    expect(element.querySelector('[data-testid="review-error"]')?.getAttribute('role')).toBe('alert');
    expect(button('review-submit').disabled).toBe(true);
  });

  it('clears the comment on reset and focuses it', () => {
    render();
    type('Draft');

    fixture.componentInstance.reset();
    fixture.componentInstance.focus();
    fixture.detectChanges();

    expect(textarea().value).toBe('');
    expect(document.activeElement).toBe(textarea());
  });

  it('emits cancelled from Cancel and the close button', () => {
    render();

    button('review-cancel').click();
    button('review-close').click();

    expect(cancelled).toBe(2);
  });

  it('does nothing without a target', () => {
    render(null);
    submit();

    expect(element.querySelector('#review-title')?.textContent?.trim()).toBe('Review');
    expect(button('review-submit').disabled).toBe(true);
    expect(submitted).toEqual([]);
  });
});
