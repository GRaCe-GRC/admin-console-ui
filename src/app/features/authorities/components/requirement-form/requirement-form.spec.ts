import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardRequirement } from '../../../../core/dashboard/dashboard';
import { CreateRequirementRequest, UpdateRequirementRequest, requirementOptions } from '../../models/requirement';
import { RequirementForm } from './requirement-form';

describe('RequirementForm', () => {
  function requirement(id: string, provisionRef: string, heading: string | null, children: DashboardRequirement[] = []): DashboardRequirement {
    return { status: 'APPROVED', reviewedBy: null, reviewedAt: null, reviewComment: null, id, provisionRef, heading, text: null, createdAt: '2026-10-04T09:00:00Z', createdBy: 'admin-console', mappedControls: [], children };
  }

  const art51 = requirement('r51', 'Art. 5(1)', null);
  const art5 = requirement('r5', 'Art. 5', 'Governance', [art51]);
  const art6 = requirement('r6', 'Art. 6', 'ICT risk');

  let fixture: ComponentFixture<RequirementForm>;
  let element: HTMLElement;
  let created: Omit<CreateRequirementRequest, 'fileId'>[];
  let saved: UpdateRequirementRequest[];
  let cancelled: number;

  beforeEach(() => {
    fixture = TestBed.createComponent(RequirementForm);
    element = fixture.nativeElement as HTMLElement;
    created = [];
    saved = [];
    cancelled = 0;
    fixture.componentInstance.create.subscribe((request) => created.push(request));
    fixture.componentInstance.save.subscribe((request) => saved.push(request));
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    fixture.componentRef.setInput('options', requirementOptions([art5, art6]));
    fixture.detectChanges();
  });

  function type(field: string, value: string): void {
    const input = element.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${field}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function choose(value: string): void {
    const select = element.querySelector<HTMLSelectElement>('select')!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function submit(): void {
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function text(testId: string): string | undefined {
    return element.querySelector(`[data-testid="${testId}"]`)?.textContent?.trim();
  }

  it('offers every requirement of the file as parent, indented by level, after Top level', () => {
    const options = Array.from(element.querySelectorAll('option')).map((option) => [option.value, option.textContent]);

    expect(options).toEqual([
      ['', 'Top level'],
      ['r5', 'Art. 5 Governance'],
      ['r51', '  Art. 5(1)'],
      ['r6', 'Art. 6 ICT risk'],
    ]);
    expect(element.querySelector('#requirement-create-title')?.textContent?.trim()).toBe('New requirement');
    expect(text('placement')).toBe('Added at the top level of the file.');
  });

  it('starts under the given parent and says where the requirement goes', () => {
    fixture.componentInstance.reset('r51');
    fixture.detectChanges();

    expect(element.querySelector<HTMLSelectElement>('select')!.value).toBe('r51');
    expect(text('placement')).toBe('Added under Art. 5(1). Clear Parent to add it at the top level.');
  });

  it('ignores a parent that is not in the file', () => {
    fixture.componentInstance.reset('elsewhere');
    fixture.detectChanges();

    expect(element.querySelector<HTMLSelectElement>('select')!.value).toBe('');
  });

  it('updates the placement when the parent changes', () => {
    choose('r5');
    expect(text('placement')).toBe('Added under Art. 5 Governance. Clear Parent to add it at the top level.');

    choose('');
    expect(text('placement')).toBe('Added at the top level of the file.');
  });

  it('emits the trimmed request with the parent', () => {
    choose('r5');
    type('provisionRef', ' Art. 5(2) ');
    type('heading', ' Roles ');
    type('text', ' The management body shall... ');
    submit();

    expect(created).toEqual([{ parentRequirementId: 'r5', provisionRef: 'Art. 5(2)', heading: 'Roles', text: 'The management body shall...' }]);
  });

  it('sends null for a top-level requirement and empty optional fields', () => {
    type('provisionRef', 'Art. 7');
    type('heading', '  ');
    submit();

    expect(created).toEqual([{ parentRequirementId: null, provisionRef: 'Art. 7', heading: null, text: null }]);
  });

  it('asks for the provision and does not emit without it', () => {
    submit();

    expect(text('provisionRef-error')).toBe('Enter the provision, for example Art. 5(2).');
    expect(element.querySelector('#requirement-provision')?.getAttribute('aria-invalid')).toBe('true');
    expect(element.querySelector('#requirement-provision')?.getAttribute('aria-describedby')).toBe('requirement-provision-error');
    expect(created).toEqual([]);
  });

  it('rejects a heading longer than 255 characters', () => {
    type('provisionRef', 'Art. 7');
    type('heading', 'x'.repeat(256));
    submit();

    expect(text('heading-error')).toBe('Use at most 255 characters.');
    expect(created).toEqual([]);
  });

  it('shows the server field errors and the form error', () => {
    fixture.componentRef.setInput('serverErrors', { provisionRef: 'must not be blank', text: 'too long', parentRequirementId: 'unknown' });
    fixture.componentRef.setInput('formError', 'Check the highlighted fields.');
    fixture.detectChanges();

    expect(text('provisionRef-error')).toBe('must not be blank');
    expect(text('text-error')).toBe('too long');
    expect(text('parentRequirementId-error')).toBe('unknown');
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

  it('clears the fields on reset and focuses the provision on focus', () => {
    type('provisionRef', 'Art. 7');
    fixture.componentInstance.reset();
    fixture.componentInstance.focus();
    fixture.detectChanges();

    const provision = element.querySelector<HTMLInputElement>('#requirement-provision')!;
    expect(provision.value).toBe('');
    expect(document.activeElement).toBe(provision);
  });

  describe('in edit mode', () => {
    const current: UpdateRequirementRequest = { provisionRef: 'Art. 5', heading: 'Governance', text: 'Financial entities shall...' };

    function edit(values: UpdateRequirementRequest = current): void {
      fixture.componentRef.setInput('current', values);
      fixture.detectChanges();
    }

    function value(field: string): string {
      return element.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${field}"]`)!.value;
    }

    it('is titled Edit requirement, saves with Save, prefills the values and hides the parent', () => {
      edit();

      expect(element.querySelector('#requirement-create-title')?.textContent?.trim()).toBe('Edit requirement');
      expect(text('placement')).toBe('Its file and parent stay the same.');
      expect(text('submit')).toBe('Save');
      expect([value('provisionRef'), value('heading'), value('text')]).toEqual(['Art. 5', 'Governance', 'Financial entities shall...']);
      expect(element.querySelector('select')).toBeNull();
    });

    it('emits the provision, heading and text to save, with cleared fields as null, and never creates', () => {
      edit();
      type('provisionRef', ' Art. 5a ');
      type('heading', ' ');
      type('text', '');
      submit();

      expect(saved).toEqual([{ provisionRef: 'Art. 5a', heading: null, text: null }]);
      expect(created).toEqual([]);
    });

    it('prefills missing heading and text as empty fields and validates the provision', () => {
      edit({ provisionRef: 'Art. 6', heading: null, text: null });
      expect([value('heading'), value('text')]).toEqual(['', '']);

      type('provisionRef', '');
      submit();

      expect(text('provisionRef-error')).toBe('Enter the provision, for example Art. 5(2).');
      expect(saved).toEqual([]);
    });

    it('goes back to the current values on reset, and to an empty form with the given parent when creating again', () => {
      edit();
      type('provisionRef', 'Changed');
      fixture.componentInstance.reset();
      fixture.detectChanges();
      expect(value('provisionRef')).toBe('Art. 5');

      fixture.componentInstance.reset('r6');
      fixture.componentRef.setInput('current', null);
      fixture.detectChanges();

      expect(value('provisionRef')).toBe('');
      expect(element.querySelector<HTMLSelectElement>('select')!.value).toBe('r6');
      expect(element.querySelector('#requirement-create-title')?.textContent?.trim()).toBe('New requirement');
    });
  });
});
