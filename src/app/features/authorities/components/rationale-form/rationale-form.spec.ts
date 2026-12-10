import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardMappedControl } from '../../../../core/dashboard/dashboard';
import { UpdateMappingRequest } from '../../models/mapping';
import { RationaleForm } from './rationale-form';

describe('RationaleForm', () => {
  const ac2: DashboardMappedControl = {
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    mappingId: '9d8c7b6a-0000-4000-8000-000000000001',
    controlId: '2b3c4d5e-0000-4000-8000-000000000001',
    controlRef: 'AC-2',
    title: 'Account Management',
    rationale: 'Account approvals implement authorization of access.',
  };

  let fixture: ComponentFixture<RationaleForm>;
  let element: HTMLElement;
  let saved: UpdateMappingRequest[];
  let cancelled: number;

  beforeEach(() => {
    fixture = TestBed.createComponent(RationaleForm);
    element = fixture.nativeElement as HTMLElement;
    saved = [];
    cancelled = 0;
    fixture.componentInstance.save.subscribe((request) => saved.push(request));
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    fixture.componentRef.setInput('current', ac2);
    fixture.componentRef.setInput('requirementLabel', 'Art. 5(1) Management body responsibility');
    fixture.detectChanges();
  });

  function textarea(): HTMLTextAreaElement {
    return element.querySelector<HTMLTextAreaElement>('#mapping-rationale')!;
  }

  function type(value: string): void {
    textarea().value = value;
    textarea().dispatchEvent(new Event('input'));
  }

  function submit(): void {
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function text(testId: string): string | undefined {
    return element.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  it('names the control and the requirement and prefills the rationale', () => {
    expect(element.querySelector('#rationale-title')?.textContent?.trim()).toBe('Edit rationale');
    expect(text('rationale-sub')).toBe('Why AC-2 Account Management satisfies Art. 5(1) Management body responsibility.');
    expect(textarea().value).toBe('Account approvals implement authorization of access.');
    expect(text('rationale-save')).toBe('Save');
    expect(element.querySelector('#mapping-rationale-hint')?.textContent?.trim()).toBe('Leave it empty to clear the rationale.');
  });

  it('emits the trimmed rationale', () => {
    type('  Covers the requirement in full ');
    submit();

    expect(saved).toEqual([{ rationale: 'Covers the requirement in full' }]);
  });

  it('emits null for an empty rationale', () => {
    type('   ');
    submit();

    expect(saved).toEqual([{ rationale: null }]);
  });

  it('prefills an empty field for a mapping without rationale', () => {
    fixture.componentRef.setInput('current', { ...ac2, rationale: null });
    fixture.detectChanges();

    expect(textarea().value).toBe('');
  });

  it('shows the server field error and the form error', () => {
    fixture.componentRef.setInput('serverErrors', { rationale: 'is too long' });
    fixture.componentRef.setInput('formError', 'Check the highlighted fields.');
    fixture.detectChanges();

    expect(text('rationale-error')).toBe('is too long');
    expect(text('rationale-form-error')).toBe('Check the highlighted fields.');
    expect(textarea().getAttribute('aria-invalid')).toBe('true');
  });

  it('disables Save while submitting', () => {
    fixture.componentRef.setInput('submitting', true);
    fixture.detectChanges();

    expect(element.querySelector<HTMLButtonElement>('[data-testid="rationale-save"]')!.disabled).toBe(true);
  });

  it('emits cancelled from Cancel and from the close button', () => {
    element.querySelector<HTMLButtonElement>('[data-testid="rationale-cancel"]')!.click();
    element.querySelector<HTMLButtonElement>('[data-testid="rationale-close"]')!.click();

    expect(cancelled).toBe(2);
  });

  it('goes back to the current rationale on reset and focuses the field on focus', () => {
    type('Changed');
    fixture.componentInstance.reset();
    fixture.componentInstance.focus();
    fixture.detectChanges();

    expect(textarea().value).toBe('Account approvals implement authorization of access.');
    expect(document.activeElement).toBe(textarea());
  });
});
