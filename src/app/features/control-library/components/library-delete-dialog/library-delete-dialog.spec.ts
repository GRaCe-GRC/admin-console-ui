import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LibraryDeleteDialog } from './library-delete-dialog';

describe('LibraryDeleteDialog', () => {
  let fixture: ComponentFixture<LibraryDeleteDialog>;
  let element: HTMLElement;
  let confirmed: number;
  let cancelled: number;

  beforeEach(() => {
    fixture = TestBed.createComponent(LibraryDeleteDialog);
    element = fixture.nativeElement as HTMLElement;
    confirmed = 0;
    cancelled = 0;
    fixture.componentInstance.confirmed.subscribe(() => confirmed++);
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    fixture.componentRef.setInput('heading', 'Delete control?');
    fixture.componentRef.setInput('name', 'AC-2 Account Management');
    fixture.detectChanges();
  });

  function text(testId: string): string | undefined {
    return element.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  function button(testId: string): HTMLButtonElement | null {
    return element.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
  }

  it('asks to confirm and emits confirmed', () => {
    expect(element.querySelector('#library-delete-title')?.textContent?.trim()).toBe('Delete control?');
    expect(text('library-delete-text')).toBe('AC-2 Account Management will be removed from the control library. This cannot be undone.');
    expect(button('cancel-library-delete')?.textContent?.trim()).toBe('Cancel');

    button('confirm-library-delete')!.click();

    expect(confirmed).toBe(1);
  });

  it('explains why it cannot delete yet and offers only Close', () => {
    fixture.componentRef.setInput('blocked', 'It has 1 enhancement. Delete it first, then delete this control.');
    fixture.detectChanges();

    expect(text('library-delete-text')).toBe('AC-2 Account Management');
    expect(text('library-delete-blocked')).toBe('It has 1 enhancement. Delete it first, then delete this control.');
    expect(button('confirm-library-delete')).toBeNull();
    expect(button('cancel-library-delete')?.textContent?.trim()).toBe('Close');
  });

  it('shows an error', () => {
    fixture.componentRef.setInput('error', 'The control could not be deleted. Try again later.');
    fixture.detectChanges();

    expect(text('library-delete-error')).toBe('The control could not be deleted. Try again later.');
  });

  it('disables Delete while deleting', () => {
    fixture.componentRef.setInput('deleting', true);
    fixture.detectChanges();

    expect(button('confirm-library-delete')!.disabled).toBe(true);
  });

  it('emits cancelled from Cancel and from the close button', () => {
    button('cancel-library-delete')!.click();
    button('library-delete-close')!.click();

    expect(cancelled).toBe(2);
  });
});
