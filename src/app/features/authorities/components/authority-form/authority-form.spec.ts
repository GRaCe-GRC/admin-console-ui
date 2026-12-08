import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CreateAuthorityRequest, UpdateAuthorityRequest } from '../../models/authority';
import { AuthorityForm } from './authority-form';

describe('AuthorityForm', () => {
  let fixture: ComponentFixture<AuthorityForm>;
  let element: HTMLElement;
  let created: CreateAuthorityRequest[];
  let saved: UpdateAuthorityRequest[];
  let cancelled: number;

  beforeEach(() => {
    fixture = TestBed.createComponent(AuthorityForm);
    element = fixture.nativeElement as HTMLElement;
    created = [];
    saved = [];
    cancelled = 0;
    fixture.componentInstance.create.subscribe((request) => created.push(request));
    fixture.componentInstance.save.subscribe((request) => saved.push(request));
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    fixture.detectChanges();
  });

  function type(field: string, value: string): void {
    const input = element.querySelector<HTMLInputElement>(`input[name="${field}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function submit(): void {
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function text(testId: string): string | undefined {
    return element.querySelector(`[data-testid="${testId}"]`)?.textContent?.trim();
  }

  it('says who creates the authority', () => {
    expect(element.querySelector('#create-title')?.textContent?.trim()).toBe('New authority');
    expect(element.textContent).toContain('It is created enabled, by Compliance Expert.');
  });

  it('emits the request when both fields are filled in', () => {
    type('name', 'European Banking Authority');
    type('jurisdiction', 'EU');
    submit();

    expect(created).toEqual([{ name: 'European Banking Authority', jurisdiction: 'EU' }]);
  });

  it('explains which fields are missing and does not emit', () => {
    submit();

    expect(text('name-error')).toBe("Enter the authority's name.");
    expect(text('jurisdiction-error')).toBe('Enter the jurisdiction, for example EU or UK.');
    expect(element.querySelector('#authority-name')?.getAttribute('aria-invalid')).toBe('true');
    expect(element.querySelector('#authority-name')?.getAttribute('aria-describedby')).toBe('authority-name-error');
    expect(element.querySelector('.field.invalid')).not.toBeNull();
    expect(created).toEqual([]);
  });

  it('rejects values longer than 255 characters', () => {
    type('name', 'x'.repeat(256));
    type('jurisdiction', 'EU');
    submit();

    expect(text('name-error')).toBe('Use at most 255 characters.');
    expect(created).toEqual([]);
  });

  it('shows the server field errors and the form error', () => {
    fixture.componentRef.setInput('serverErrors', { name: 'must not be blank' });
    fixture.componentRef.setInput('formError', 'Check the highlighted fields.');
    fixture.detectChanges();

    expect(text('name-error')).toBe('must not be blank');
    expect(text('create-error')).toBe('Check the highlighted fields.');
  });

  it('disables the submit button while submitting', () => {
    fixture.componentRef.setInput('submitting', true);
    fixture.detectChanges();

    expect(element.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
  });

  it('emits cancelled from Cancel and from the close button', () => {
    element.querySelector<HTMLButtonElement>('[data-testid="cancel"]')!.click();
    element.querySelector<HTMLButtonElement>('[data-testid="close"]')!.click();

    expect(cancelled).toBe(2);
  });

  it('clears the fields on reset and focuses the name on focus', () => {
    type('name', 'European Banking Authority');
    fixture.componentInstance.reset();
    fixture.componentInstance.focus();
    fixture.detectChanges();

    const name = element.querySelector<HTMLInputElement>('#authority-name')!;
    expect(name.value).toBe('');
    expect(document.activeElement).toBe(name);
  });

  describe('in edit mode', () => {
    const current: UpdateAuthorityRequest = { name: 'European Banking Authority', jurisdiction: 'EU', enabled: true };

    function edit(values: UpdateAuthorityRequest = current): void {
      fixture.componentRef.setInput('current', values);
      fixture.detectChanges();
    }

    function enabled(): HTMLInputElement {
      return element.querySelector<HTMLInputElement>('[data-testid="enabled"]')!;
    }

    it('has no Enabled switch when creating', () => {
      expect(element.querySelector('[data-testid="enabled"]')).toBeNull();
    });

    it('is titled Edit authority, saves with Save and prefills the current values', () => {
      edit();

      expect(element.querySelector('#create-title')?.textContent?.trim()).toBe('Edit authority');
      expect(text('submit')).toBe('Save');
      expect(element.querySelector<HTMLInputElement>('#authority-name')!.value).toBe('European Banking Authority');
      expect(element.querySelector<HTMLInputElement>('#authority-jurisdiction')!.value).toBe('EU');
      expect(enabled().checked).toBe(true);
      expect(enabled().getAttribute('role')).toBe('switch');
      expect(enabled().closest('label')?.textContent?.trim()).toBe('Enabled');
    });

    it('emits every field to save, including a switched-off status, and never creates', () => {
      edit();
      type('name', 'EBA');
      enabled().click();
      submit();

      expect(saved).toEqual([{ name: 'EBA', jurisdiction: 'EU', enabled: false }]);
      expect(created).toEqual([]);
    });

    it('prefills a disabled authority with the switch off', () => {
      edit({ ...current, enabled: false });

      expect(enabled().checked).toBe(false);
    });

    it('validates the fields as when creating', () => {
      edit();
      type('name', '');
      submit();

      expect(text('name-error')).toBe("Enter the authority's name.");
      expect(saved).toEqual([]);
    });

    it('goes back to the current values on reset and to empty fields when creating again', () => {
      edit();
      type('name', 'Changed');
      fixture.componentInstance.reset();
      fixture.detectChanges();
      expect(element.querySelector<HTMLInputElement>('#authority-name')!.value).toBe('European Banking Authority');

      fixture.componentRef.setInput('current', null);
      fixture.detectChanges();
      expect(element.querySelector<HTMLInputElement>('#authority-name')!.value).toBe('');
      expect(element.querySelector('#create-title')?.textContent?.trim()).toBe('New authority');
    });
  });
});
