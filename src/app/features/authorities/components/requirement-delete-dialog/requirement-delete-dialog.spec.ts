import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardMappedControl, DashboardRequirement } from '../../../../core/dashboard/dashboard';
import { RequirementDeleteDialog } from './requirement-delete-dialog';

describe('RequirementDeleteDialog', () => {
  const article: DashboardRequirement = {
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    id: '1a2b3c4d-0000-4000-8000-000000000001',
    provisionRef: 'Art. 5',
    heading: 'Governance and organisation',
    text: null,
    createdAt: '2026-10-04T09:00:00Z',
    createdBy: 'admin-console',
    mappedControls: [],
    children: [],
  };

  let fixture: ComponentFixture<RequirementDeleteDialog>;
  let element: HTMLElement;
  let confirmed: DashboardRequirement[];
  let cancelled: number;

  function render(value: DashboardRequirement | null, inputs: { deleting?: boolean; error?: string | null } = {}): void {
    fixture = TestBed.createComponent(RequirementDeleteDialog);
    element = fixture.nativeElement as HTMLElement;
    confirmed = [];
    cancelled = 0;
    fixture.componentInstance.confirmed.subscribe((emitted) => confirmed.push(emitted));
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    fixture.componentRef.setInput('requirement', value);
    fixture.componentRef.setInput('deleting', inputs.deleting ?? false);
    fixture.componentRef.setInput('error', inputs.error ?? null);
    fixture.detectChanges();
  }

  function button(testId: string): HTMLButtonElement {
    return element.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)!;
  }

  function text(testId: string): string | undefined {
    return element.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  it('asks to confirm and names the provision and heading', () => {
    render(article);

    expect(element.querySelector('#requirement-delete-title')?.textContent?.trim()).toBe('Delete requirement?');
    expect(text('requirement-delete-text')).toBe(
      'Art. 5 Governance and organisation will be removed from the regulatory database. This cannot be undone.',
    );
    expect(element.querySelector('[data-testid="requirement-delete-blocked"]')).toBeNull();
    expect(button('cancel-requirement-delete').textContent?.trim()).toBe('Cancel');
  });

  it('names a requirement without heading by its provision', () => {
    render({ ...article, heading: null });

    expect(text('requirement-delete-text')).toContain('Art. 5 will be removed');
  });

  it('emits the requirement when Delete is pressed', () => {
    render(article);

    button('confirm-requirement-delete').click();

    expect(confirmed).toEqual([article]);
  });

  it('emits cancelled from Cancel and from the close button', () => {
    render(article);

    button('cancel-requirement-delete').click();
    button('requirement-delete-close').click();

    expect(cancelled).toBe(2);
    expect(confirmed).toEqual([]);
  });

  it('disables Delete while deleting and when there is no requirement', () => {
    render(article, { deleting: true });
    expect(button('confirm-requirement-delete').disabled).toBe(true);

    render(null);
    expect(button('confirm-requirement-delete').disabled).toBe(true);
    expect(element.querySelector('[data-testid="requirement-delete-text"]')).toBeNull();
  });

  it('does not emit when confirmed without a requirement', () => {
    render(null);

    (fixture.componentInstance as unknown as { confirm(): void }).confirm();

    expect(confirmed).toEqual([]);
  });

  it('explains that the child requirements must be deleted first and offers no Delete button', () => {
    render({ ...article, children: [{ ...article, id: 'a' }, { ...article, id: 'b' }] });

    expect(text('requirement-delete-text')).toBe('Art. 5 Governance and organisation');
    expect(text('requirement-delete-blocked')).toBe('It has 2 child requirements. Delete them first, then delete this requirement.');
    expect(element.querySelector('[data-testid="confirm-requirement-delete"]')).toBeNull();
    expect(button('cancel-requirement-delete').textContent?.trim()).toBe('Close');

    render({ ...article, children: [{ ...article, id: 'a' }] });
    expect(text('requirement-delete-blocked')).toBe('It has 1 child requirement. Delete it first, then delete this requirement.');
  });

  it('explains that the mapped controls must be removed first and offers no Delete button', () => {
    const mapped: DashboardMappedControl = { mappingId: 'm1', controlId: 'c1', controlRef: 'AC-2', title: 'Account Management', rationale: null, status: 'APPROVED', reviewedBy: null, reviewedAt: null, reviewComment: null };
    render({ ...article, mappedControls: [mapped, { ...mapped, mappingId: 'm2', controlId: 'c2' }] });

    expect(text('requirement-delete-text')).toBe('Art. 5 Governance and organisation');
    expect(text('requirement-delete-mapped')).toBe('It has 2 mapped controls. Remove them first, then delete this requirement.');
    expect(element.querySelector('[data-testid="requirement-delete-blocked"]')).toBeNull();
    expect(element.querySelector('[data-testid="confirm-requirement-delete"]')).toBeNull();
    expect(button('cancel-requirement-delete').textContent?.trim()).toBe('Close');
  });

  it('uses the singular for one mapped control and explains children and mappings together', () => {
    const mapped: DashboardMappedControl = { mappingId: 'm1', controlId: 'c1', controlRef: 'AC-2', title: 'Account Management', rationale: null, status: 'APPROVED', reviewedBy: null, reviewedAt: null, reviewComment: null };
    render({ ...article, mappedControls: [mapped], children: [{ ...article, id: 'child', provisionRef: 'Art. 5(1)' }] });

    expect(text('requirement-delete-blocked')).toBe('It has 1 child requirement. Delete it first, then delete this requirement.');
    expect(text('requirement-delete-mapped')).toBe('It has 1 mapped control. Remove it first, then delete this requirement.');
    expect(element.querySelector('[data-testid="confirm-requirement-delete"]')).toBeNull();
  });

  it('shows the error message', () => {
    render(article, { error: 'The requirement could not be deleted. Try again later.' });

    expect(text('requirement-delete-error')).toBe('The requirement could not be deleted. Try again later.');
  });
});
