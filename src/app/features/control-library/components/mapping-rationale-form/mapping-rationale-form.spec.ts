import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UpdateMappingRequest } from '../../models/mapping';
import { MappingRationaleForm } from './mapping-rationale-form';

describe('MappingRationaleForm', () => {
  let fixture: ComponentFixture<MappingRationaleForm>;
  let element: HTMLElement;
  let saved: UpdateMappingRequest[];
  let cancelled: number;

  beforeEach(() => {
    fixture = TestBed.createComponent(MappingRationaleForm);
    element = fixture.nativeElement as HTMLElement;
    saved = [];
    cancelled = 0;
    fixture.componentInstance.save.subscribe((request) => saved.push(request));
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    fixture.componentRef.setInput('requirementLabel', 'Art. 5(1) Management body (DORA)');
    fixture.componentRef.setInput('current', 'Least privilege is part of the framework.');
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
    return element.querySelector(`[data-testid="${testId}"]`)?.textContent?.trim();
  }

  it('shows the requirement and the current rationale', () => {
    expect(element.querySelector('h2')?.textContent?.trim()).toBe('Edit rationale');
    expect(text('mapping-rationale-sub')).toBe('Why this control satisfies Art. 5(1) Management body (DORA).');
    expect(textarea().value).toBe('Least privilege is part of the framework.');
    expect(element.querySelector('button[type="submit"]')?.textContent?.trim()).toBe('Save');
  });

  it('emits the trimmed rationale', () => {
    type('  Covers the management body.  ');
    submit();

    expect(saved).toEqual([{ rationale: 'Covers the management body.' }]);
  });

  it('emits null for an empty rationale', () => {
    type('   ');
    submit();

    expect(saved).toEqual([{ rationale: null }]);
  });

  it('starts empty without a rationale and follows the current value', () => {
    fixture.componentRef.setInput('current', null);
    fixture.detectChanges();
    expect(textarea().value).toBe('');

    fixture.componentRef.setInput('current', 'Another reason.');
    fixture.detectChanges();
    expect(textarea().value).toBe('Another reason.');
  });

  it('goes back to the current rationale on reset and focuses it on focus', () => {
    type('Changed');
    fixture.componentInstance.reset();
    fixture.componentInstance.focus();

    expect(textarea().value).toBe('Least privilege is part of the framework.');
    expect(document.activeElement).toBe(textarea());
  });

  it('shows the server field error and the form error, and waits for a change before saving again', () => {
    fixture.componentRef.setInput('serverErrors', { rationale: 'is too long' });
    fixture.componentRef.setInput('formError', 'Check the highlighted fields.');
    fixture.detectChanges();

    expect(text('rationale-error')).toBe('is too long');
    expect(textarea().getAttribute('aria-invalid')).toBe('true');
    expect(text('rationale-form-error')).toBe('Check the highlighted fields.');

    submit();
    expect(saved).toEqual([]);

    type('Shorter');
    submit();
    expect(saved).toEqual([{ rationale: 'Shorter' }]);
  });

  it('ignores server errors for other fields', () => {
    fixture.componentRef.setInput('serverErrors', { requirementId: 'is unknown' });
    fixture.detectChanges();

    expect(element.querySelector('[data-testid="rationale-error"]')).toBeNull();
  });

  it('disables Save while submitting', () => {
    fixture.componentRef.setInput('submitting', true);
    fixture.detectChanges();

    expect(element.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
  });

  it('emits cancelled from Cancel and from the close button', () => {
    element.querySelector<HTMLButtonElement>('[data-testid="cancel"]')!.click();
    element.querySelector<HTMLButtonElement>('[data-testid="close"]')!.click();

    expect(cancelled).toBe(2);
  });
});
