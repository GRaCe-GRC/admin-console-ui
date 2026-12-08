import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardControl } from '../../../../core/dashboard/dashboard';
import { CreateControlRequest } from '../../models/control';
import { controlRows } from '../../models/control-tree';
import { ControlForm } from './control-form';

describe('ControlForm', () => {
  const ac61: DashboardControl = {
    id: 'c-ac61',
    controlRef: 'AC-6(1)',
    title: 'Authorize Access to Security Functions',
    statement: null,
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    mappedRequirements: [],
    enhancements: [],
  };
  const ac6: DashboardControl = { ...ac61, id: 'c-ac6', controlRef: 'AC-6', title: 'Least Privilege', enhancements: [ac61] };

  let fixture: ComponentFixture<ControlForm>;
  let element: HTMLElement;
  let created: Omit<CreateControlRequest, 'groupId'>[];
  let cancelled: number;

  beforeEach(() => {
    fixture = TestBed.createComponent(ControlForm);
    element = fixture.nativeElement as HTMLElement;
    created = [];
    cancelled = 0;
    fixture.componentInstance.create.subscribe((request) => created.push(request));
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    fixture.componentRef.setInput('groupLabel', 'AC · Access Control');
    fixture.componentRef.setInput('parents', controlRows([ac6]));
    fixture.detectChanges();
  });

  function type(field: string, value: string): void {
    const input = element.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${field}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function choose(value: string): void {
    const select = element.querySelector<HTMLSelectElement>('select[name="parentControlId"]')!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
  }

  function submit(): void {
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function text(testId: string): string | undefined {
    return element.querySelector(`[data-testid="${testId}"]`)?.textContent?.trim();
  }

  it('says which group the control goes into', () => {
    expect(element.querySelector('#control-create-title')?.textContent?.trim()).toBe('New control');
    expect(text('control-form-sub')).toBe('In AC · Access Control.');
  });

  it('says when the control has no group', () => {
    fixture.componentRef.setInput('groupLabel', null);
    fixture.detectChanges();

    expect(text('control-form-sub')).toBe('Not in a group.');
  });

  it('offers the controls of the group as the control to enhance', () => {
    const options = Array.from(element.querySelectorAll('option')).map((option) => [option.value, option.textContent]);

    expect(options).toEqual([
      ['', 'None: a control of its own'],
      ['c-ac6', 'AC-6 Least Privilege'],
      ['c-ac61', '   AC-6(1) Authorize Access to Security Functions'],
    ]);
  });

  it('hides the choice when the group has no controls', () => {
    fixture.componentRef.setInput('parents', []);
    fixture.detectChanges();

    expect(element.querySelector('select')).toBeNull();
  });

  it('emits a control with trimmed fields and a null statement when blank', () => {
    type('controlRef', ' AC-17 ');
    type('title', ' Remote Access ');
    type('statement', '   ');
    submit();

    expect(created).toEqual([{ parentControlId: null, controlRef: 'AC-17', title: 'Remote Access', statement: null }]);
  });

  it('emits an enhancement of the chosen control with its statement', () => {
    choose('c-ac6');
    type('controlRef', 'AC-6(2)');
    type('title', 'Non-privileged Access');
    type('statement', 'Require non-privileged accounts.');
    submit();

    expect(created).toEqual([
      { parentControlId: 'c-ac6', controlRef: 'AC-6(2)', title: 'Non-privileged Access', statement: 'Require non-privileged accounts.' },
    ]);
  });

  it('asks for the reference and the title', () => {
    submit();

    expect(text('controlRef-error')).toBe("Enter the control's reference.");
    expect(text('title-error')).toBe("Enter the control's title.");
    expect(element.querySelector('[data-testid="statement-error"]')).toBeNull();
    expect(created).toEqual([]);
  });

  it('rejects a reference longer than 255 characters', () => {
    type('controlRef', 'x'.repeat(256));
    type('title', 'Remote Access');
    submit();

    expect(text('controlRef-error')).toBe('Use at most 255 characters.');
  });

  it('shows the server field errors and the form error', () => {
    fixture.componentRef.setInput('serverErrors', { statement: 'is too long', parentControlId: 'is not a control' });
    fixture.componentRef.setInput('formError', 'Check the highlighted fields.');
    fixture.detectChanges();

    expect(text('statement-error')).toBe('is too long');
    expect(text('parentControlId-error')).toBe('is not a control');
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

  it('clears the fields on reset and focuses the reference on focus', () => {
    choose('c-ac6');
    type('controlRef', 'AC-17');
    fixture.componentInstance.reset();
    fixture.componentInstance.focus();
    fixture.detectChanges();

    const ref = element.querySelector<HTMLInputElement>('#control-ref')!;
    expect(ref.value).toBe('');
    expect(element.querySelector<HTMLSelectElement>('select')!.value).toBe('');
    expect(document.activeElement).toBe(ref);
  });
});
