import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardControlGroup } from '../../../../core/dashboard/dashboard';
import { CreateControlGroupRequest } from '../../models/control-group';
import { groupRows } from '../../models/control-tree';
import { ControlGroupForm } from './control-group-form';

describe('ControlGroupForm', () => {
  const ac1: DashboardControlGroup = {
    id: 'g-ac1',
    groupRef: 'AC.1',
    title: 'Account policies',
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    controls: [],
    children: [],
  };
  const ac: DashboardControlGroup = { ...ac1, id: 'g-ac', groupRef: 'AC', title: 'Access Control', children: [ac1] };

  let fixture: ComponentFixture<ControlGroupForm>;
  let element: HTMLElement;
  let created: CreateControlGroupRequest[];
  let cancelled: number;

  beforeEach(() => {
    fixture = TestBed.createComponent(ControlGroupForm);
    element = fixture.nativeElement as HTMLElement;
    created = [];
    cancelled = 0;
    fixture.componentInstance.create.subscribe((request) => created.push(request));
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    fixture.componentRef.setInput('groups', groupRows([ac]));
    fixture.detectChanges();
  });

  function type(field: string, value: string): void {
    const input = element.querySelector<HTMLInputElement>(`input[name="${field}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function choose(value: string): void {
    const select = element.querySelector<HTMLSelectElement>('select[name="parentGroupId"]')!;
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

  it('offers the top level and every group, nested ones indented, as parent', () => {
    const options = Array.from(element.querySelectorAll('option')).map((option) => [option.value, option.textContent]);

    expect(options).toEqual([
      ['', 'Top level'],
      ['g-ac', 'AC · Access Control'],
      ['g-ac1', '   AC.1 · Account policies'],
    ]);
  });

  it('emits a top-level group with trimmed fields', () => {
    type('groupRef', ' SC ');
    type('title', ' System and Communications Protection ');
    submit();

    expect(created).toEqual([{ parentGroupId: null, groupRef: 'SC', title: 'System and Communications Protection' }]);
  });

  it('emits the chosen parent group', () => {
    choose('g-ac1');
    type('groupRef', 'AC.1.a');
    type('title', 'Shared accounts');
    submit();

    expect(created).toEqual([{ parentGroupId: 'g-ac1', groupRef: 'AC.1.a', title: 'Shared accounts' }]);
  });

  it('asks for the reference and the title', () => {
    submit();

    expect(text('groupRef-error')).toBe("Enter the group's reference.");
    expect(text('title-error')).toBe("Enter the group's title.");
    expect(element.querySelector('#control-group-ref')?.getAttribute('aria-invalid')).toBe('true');
    expect(created).toEqual([]);
  });

  it('rejects values longer than 255 characters', () => {
    type('groupRef', 'SC');
    type('title', 'x'.repeat(256));
    submit();

    expect(text('title-error')).toBe('Use at most 255 characters.');
    expect(created).toEqual([]);
  });

  it('shows the server field errors and the form error', () => {
    fixture.componentRef.setInput('serverErrors', { groupRef: 'must not be blank', parentGroupId: 'is not a group' });
    fixture.componentRef.setInput('formError', 'Check the highlighted fields.');
    fixture.detectChanges();

    expect(text('groupRef-error')).toBe('must not be blank');
    expect(text('parentGroupId-error')).toBe('is not a group');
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
    choose('g-ac');
    type('groupRef', 'SC');
    fixture.componentInstance.reset();
    fixture.componentInstance.focus();
    fixture.detectChanges();

    const ref = element.querySelector<HTMLInputElement>('#control-group-ref')!;
    expect(ref.value).toBe('');
    expect(element.querySelector<HTMLSelectElement>('select')!.value).toBe('');
    expect(document.activeElement).toBe(ref);
  });

  describe('in edit mode', () => {
    let saved: CreateControlGroupRequest[];

    beforeEach(() => {
      saved = [];
      fixture.componentInstance.save.subscribe((request) => saved.push(request));
      fixture.componentRef.setInput('current', { parentGroupId: 'g-ac', groupRef: 'AC.1', title: 'Account policies' });
      fixture.detectChanges();
    });

    it('shows the current values with an edit title and Save', () => {
      expect(element.querySelector('h2')?.textContent?.trim()).toBe('Edit control group');
      expect(element.querySelector('button[type="submit"]')?.textContent?.trim()).toBe('Save');
      expect(element.querySelector<HTMLSelectElement>('select')!.value).toBe('g-ac');
      expect(element.querySelector<HTMLInputElement>('#control-group-ref')!.value).toBe('AC.1');
      expect(element.querySelector<HTMLInputElement>('#control-group-title')!.value).toBe('Account policies');
    });

    it('emits save with every field and a cleared parent as null', () => {
      choose('');
      type('title', ' Account rules ');
      submit();

      expect(saved).toEqual([{ parentGroupId: null, groupRef: 'AC.1', title: 'Account rules' }]);
      expect(created).toEqual([]);
    });

    it('goes back to the current values on reset', () => {
      type('groupRef', 'XX');
      fixture.componentInstance.reset();

      expect(element.querySelector<HTMLInputElement>('#control-group-ref')!.value).toBe('AC.1');
    });

    it('fills a new group when the current values change and empties the form without them', () => {
      fixture.componentRef.setInput('current', { parentGroupId: null, groupRef: 'AC', title: 'Access Control' });
      fixture.detectChanges();
      expect(element.querySelector<HTMLInputElement>('#control-group-ref')!.value).toBe('AC');

      fixture.componentRef.setInput('current', null);
      fixture.detectChanges();
      expect(element.querySelector<HTMLInputElement>('#control-group-ref')!.value).toBe('');
      expect(element.querySelector('h2')?.textContent?.trim()).toBe('New control group');
    });
  });
});
