import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardControl, DashboardMappedRequirement } from '../../../../core/dashboard/dashboard';
import { controlRows } from '../../models/control-tree';
import { ControlReview, ControlTable } from './control-table';

describe('ControlTable', () => {
  const mapping: DashboardMappedRequirement = {
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    mappingId: 'm-1',
    requirementId: 'r-1',
    provisionRef: 'Art. 5(1)',
    heading: 'Governance',
    fileId: 'f-1',
    fileTitle: 'DORA (EUR-Lex)',
    frameworkId: 'fw-1',
    frameworkName: 'Digital Operational Resilience Act',
    authorityId: 'a-1',
    authorityName: 'European Banking Authority',
    rationale: null,
  };
  const ac61: DashboardControl = {
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    id: 'c-ac61',
    controlRef: 'AC-6(1)',
    title: 'Authorize Access to Security Functions',
    statement: null,
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    mappedRequirements: [mapping],
    enhancements: [],
  };
  const ac6: DashboardControl = {
    ...ac61,
    id: 'c-ac6',
    controlRef: 'AC-6',
    title: 'Least Privilege',
    statement: 'Employ the principle of least privilege.',
    mappedRequirements: [mapping, { ...mapping, mappingId: 'm-2' }],
    enhancements: [ac61],
  };

  let fixture: ComponentFixture<ControlTable>;
  let element: HTMLElement;

  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  function render(controls: DashboardControl[], emptyText = 'This group has no controls yet.'): void {
    fixture = TestBed.createComponent(ControlTable);
    fixture.componentRef.setInput('rows', controlRows(controls));
    fixture.componentRef.setInput('emptyText', emptyText);
    fixture.detectChanges();
    element = fixture.nativeElement as HTMLElement;
  }

  function cells(testId: string): string[] {
    return Array.from(element.querySelectorAll(`[data-testid="${testId}"] td`)).map((cell) => cell.textContent!.replace(/\s+/g, ' ').trim());
  }

  it('shows the ref, title, statement and mapped requirements of each control', () => {
    render([ac6]);

    expect(Array.from(element.querySelectorAll('thead th')).map((cell) => cell.textContent?.trim())).toEqual(['Ref', 'Control', 'Statement', 'Status', 'Mapped to', 'Actions']);
    expect(cells('control-AC-6')).toEqual(['AC-6', 'Least Privilege', 'Employ the principle of least privilege.', 'Approved', '2 requirements', '']);
    expect(element.querySelector('[data-testid="control-AC-6"] .clamp')?.getAttribute('title')).toBe('Employ the principle of least privilege.');
  });

  it('shows the review status of each control as a pill', () => {
    render([{ ...ac6, status: 'PENDING', enhancements: [{ ...ac61, status: 'REJECTED' }] }]);

    const pill = (testId: string) => element.querySelector(`[data-testid="${testId}"] [data-testid="review-status"]`);
    expect(pill('control-AC-6')?.textContent?.trim()).toBe('Pending review');
    expect(pill('control-AC-6')?.classList.contains('warn')).toBe(true);
    expect(pill('control-AC-6(1)')?.textContent?.trim()).toBe('Rejected');
    expect(pill('control-AC-6(1)')?.classList.contains('danger')).toBe(true);
  });

  it('links each control to its page', () => {
    render([ac6]);

    expect(element.querySelector('[data-testid="control-AC-6(1)"] a.name')?.getAttribute('href')).toBe('/controls/c-ac61');
  });

  it('indents enhancements under their control and names it', () => {
    render([ac6]);

    expect(cells('control-AC-6(1)')).toEqual(['AC-6(1)', 'Authorize Access to Security FunctionsEnhancement of AC-6', 'No statement', 'Approved', '1 requirement', '']);
    expect(element.querySelector('[data-testid="control-AC-6(1)"] .sub')?.textContent?.trim()).toBe('Enhancement of AC-6');
    expect(element.querySelector<HTMLElement>('[data-testid="control-AC-6"] .ref')!.style.paddingLeft).toBe('18px');
    expect(element.querySelector<HTMLElement>('[data-testid="control-AC-6(1)"] .ref')!.style.paddingLeft).toBe('38px');
    expect(element.querySelector('[data-testid="control-AC-6"] .sub')).toBeNull();
  });

  it('emits the control to delete from its delete button', () => {
    render([ac6]);
    const removed: DashboardControl[] = [];
    fixture.componentInstance.remove.subscribe((control) => removed.push(control));

    const button = element.querySelector<HTMLButtonElement>('[data-testid="delete-control-AC-6(1)"]')!;
    expect(button.getAttribute('aria-label')).toBe('Delete AC-6(1)');
    button.click();

    expect(removed).toEqual([ac61]);
  });

  it('shows the empty text without controls', () => {
    render([], 'There are no controls yet.');

    expect(element.querySelector('[data-testid="controls-empty"]')?.textContent?.trim()).toBe('There are no controls yet.');
    expect(element.querySelector('table')).toBeNull();
  });

  it('emits the control to edit from its edit button', () => {
    render([ac6]);
    const edited: DashboardControl[] = [];
    fixture.componentInstance.edit.subscribe((control) => edited.push(control));

    const button = element.querySelector<HTMLButtonElement>('[data-testid="edit-control-AC-6(1)"]')!;
    expect(button.getAttribute('aria-label')).toBe('Edit AC-6(1)');
    button.click();

    expect(edited).toEqual([ac61]);
  });

  it('emits Approve and Reject for a pending control and offers no Reopen in the list', () => {
    const pending = { ...ac61, status: 'PENDING' as const };
    render([{ ...ac6, enhancements: [pending] }]);
    const reviews: ControlReview[] = [];
    fixture.componentInstance.review.subscribe((value) => reviews.push(value));

    const row = element.querySelector('[data-testid="control-AC-6(1)"]')!;
    expect(row.querySelector('[data-testid="review-approve"]')?.getAttribute('aria-label')).toBe('Approve AC-6(1)');
    row.querySelector<HTMLButtonElement>('[data-testid="review-approve"]')!.click();
    row.querySelector<HTMLButtonElement>('[data-testid="review-reject"]')!.click();

    expect(reviews).toEqual([
      { control: pending, status: 'APPROVED' },
      { control: pending, status: 'REJECTED' },
    ]);
    expect(element.querySelector('[data-testid="control-AC-6"] [data-testid="review-actions"]')).toBeNull();
  });
});
