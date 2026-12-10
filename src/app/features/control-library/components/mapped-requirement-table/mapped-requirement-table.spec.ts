import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardMappedRequirement } from '../../../../core/dashboard/dashboard';
import { MappedRequirementTable, MappingReview } from './mapped-requirement-table';

describe('MappedRequirementTable', () => {
  const art51: DashboardMappedRequirement = {
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    mappingId: 'm-1',
    requirementId: 'r-51',
    provisionRef: 'Art. 5(1)',
    heading: 'Management body',
    fileId: 'f-1',
    fileTitle: 'DORA (EUR-Lex)',
    frameworkId: 'fw-1',
    frameworkName: 'Digital Operational Resilience Act',
    authorityId: 'a-1',
    authorityName: 'European Banking Authority',
    rationale: 'Least privilege is part of the ICT risk framework.',
  };
  const art9: DashboardMappedRequirement = { ...art51, mappingId: 'm-2', requirementId: 'r-9', provisionRef: 'Art. 9', heading: null, rationale: null };

  let fixture: ComponentFixture<MappedRequirementTable>;
  let element: HTMLElement;

  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  function render(mappings: DashboardMappedRequirement[], removing: string | null = null): void {
    fixture = TestBed.createComponent(MappedRequirementTable);
    fixture.componentRef.setInput('mappings', mappings);
    fixture.componentRef.setInput('removing', removing);
    fixture.detectChanges();
    element = fixture.nativeElement as HTMLElement;
  }

  function text(testId: string): string | undefined {
    return element.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  function cells(testId: string): string[] {
    return Array.from(element.querySelectorAll(`[data-testid="${testId}"] td`)).map((cell) => cell.textContent!.replace(/\s+/g, ' ').trim());
  }

  it('shows the framework, authority, requirement, file and rationale of each mapping', () => {
    render([art51]);

    expect(Array.from(element.querySelectorAll('thead th')).map((cell) => cell.textContent?.trim())).toEqual(['Framework', 'Requirement', 'Rationale', 'Status', 'Actions']);
    expect(cells('mapping-Art. 5(1)')).toEqual([
      'Digital Operational Resilience ActEuropean Banking Authority',
      'Art. 5(1) Management body DORA (EUR-Lex)',
      'Least privilege is part of the ICT risk framework.',
      'Approved Reopen',
      '',
    ]);
  });

  it('shows the status of each mapping and, once reviewed, who decided, when and why', () => {
    render([
      { ...art51, status: 'REJECTED', reviewedBy: 'admin-console', reviewedAt: '2026-12-10T09:30:00Z', reviewComment: 'Wrong article.' },
      { ...art9, status: 'PENDING' },
    ]);

    const review = element.querySelector('[data-testid="mapping-review-Art. 5(1)"]')!;
    expect(review.querySelector('[data-testid="review-status"]')?.textContent?.trim()).toBe('Rejected');
    expect(review.querySelector('[data-testid="review-by"]')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Rejected by admin-console on 10 Dec 2026, 09:30 UTC');
    expect(review.querySelector('[data-testid="review-comment"]')?.textContent?.trim()).toBe('Wrong article.');
    expect(element.querySelector('[data-testid="mapping-review-Art. 5(1)"] .review.compact')).not.toBeNull();
    expect(text('mapping-review-Art. 9')).toBe('Pending review Approve Reject');
    expect(element.querySelector('[data-testid="mapping-review-Art. 9"] app-review-details')).toBeNull();
  });

  it('links the requirement to its file page', () => {
    render([art51]);

    expect(element.querySelector('a.req-link')?.getAttribute('href')).toBe('/files/f-1');
  });

  it('says when no rationale was recorded and shows a provision without heading', () => {
    render([art9]);

    expect(cells('mapping-Art. 9')[1]).toBe('Art. 9DORA (EUR-Lex)');
    expect(element.querySelector('[data-testid="mapping-Art. 9"] .hint')?.textContent?.trim()).toBe('No rationale recorded');
  });

  it('emits the mapping to remove and disables its button while it is removed', () => {
    render([art51, art9], 'm-2');
    const removed: DashboardMappedRequirement[] = [];
    fixture.componentInstance.remove.subscribe((mapping) => removed.push(mapping));

    const button = element.querySelector<HTMLButtonElement>('[data-testid="unmap-Art. 5(1)"]')!;
    expect(button.getAttribute('aria-label')).toBe('Remove mapping to Art. 5(1)');
    button.click();

    expect(removed).toEqual([art51]);
    expect(element.querySelector<HTMLButtonElement>('[data-testid="unmap-Art. 9"]')!.disabled).toBe(true);
  });

  it('shows an empty state without mappings', () => {
    render([]);

    expect(element.querySelector('[data-testid="mappings-empty"]')?.textContent?.trim()).toBe(
      'This control is not mapped to any requirement yet. Use Map to requirement to add one.',
    );
    expect(element.querySelector('table')).toBeNull();
  });

  it('emits the mapping to edit from its edit button', () => {
    render([art51]);
    const edited: DashboardMappedRequirement[] = [];
    fixture.componentInstance.edit.subscribe((mapping) => edited.push(mapping));

    const button = element.querySelector<HTMLButtonElement>('[data-testid="edit-mapping-Art. 5(1)"]')!;
    expect(button.getAttribute('aria-label')).toBe('Edit rationale for Art. 5(1)');
    button.click();

    expect(edited).toEqual([art51]);
  });

  it('emits the review of a mapping: Approve and Reject while pending, Reopen once decided', () => {
    const pending = { ...art51, status: 'PENDING' as const };
    render([pending, art9]);
    const reviews: MappingReview[] = [];
    fixture.componentInstance.review.subscribe((value) => reviews.push(value));

    const button = (ref: string, testId: string) => element.querySelector<HTMLButtonElement>(`[data-testid="mapping-${ref}"] [data-testid="${testId}"]`)!;
    expect(button('Art. 5(1)', 'review-approve').getAttribute('aria-label')).toBe('Approve mapping to Art. 5(1)');
    button('Art. 5(1)', 'review-approve').click();
    button('Art. 5(1)', 'review-reject').click();
    button('Art. 9', 'review-reopen').click();

    expect(reviews).toEqual([
      { mapping: pending, status: 'APPROVED' },
      { mapping: pending, status: 'REJECTED' },
      { mapping: art9, status: 'PENDING' },
    ]);
  });
});
