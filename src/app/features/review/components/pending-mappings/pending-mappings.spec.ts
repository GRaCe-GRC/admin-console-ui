import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardFile, DashboardFramework, DashboardMappedControl, DashboardRequirement } from '../../../../core/dashboard/dashboard';
import { ReviewTarget } from '../../../../shared/review/review-status';
import { PendingMapping } from '../../models/review-queue';
import { PendingMappings } from './pending-mappings';

describe('PendingMappings', () => {
  const ac2: DashboardMappedControl = {
    status: 'PENDING',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    mappingId: 'm-1',
    controlId: 'c-ac2',
    controlRef: 'AC-2',
    title: 'Account Management',
    rationale: 'Account approvals implement the management body sign-off.',
  };
  const art51 = { id: 'r-51', provisionRef: 'Art. 5(1)', heading: 'Management body', status: 'APPROVED' } as DashboardRequirement;
  const lex = { id: 'f-1', title: 'DORA (EUR-Lex)' } as DashboardFile;
  const dora = { id: 'fw-1', name: 'Digital Operational Resilience Act' } as DashboardFramework;
  const ready: PendingMapping = { mapping: ac2, requirement: art51, file: lex, framework: dora, controlStatus: 'APPROVED' };
  const waiting: PendingMapping = {
    ...ready,
    mapping: { ...ac2, mappingId: 'm-2', controlId: 'c-ia2', controlRef: 'IA-2', title: 'Identification', rationale: null },
    requirement: { ...art51, heading: null },
    controlStatus: 'PENDING',
  };

  let fixture: ComponentFixture<PendingMappings>;
  let element: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(PendingMappings);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('mappings', [ready, waiting]);
    fixture.detectChanges();
  });

  it('shows each mapping as requirement and control, linked to their pages', () => {
    const item = element.querySelector('[data-testid="mapping-m-1"]')!;
    const links = Array.from(item.querySelectorAll<HTMLAnchorElement>('a.title'));

    expect(Array.from(item.querySelectorAll('.tag')).map((tag) => tag.textContent?.trim())).toEqual(['Art. 5(1)', 'AC-2']);
    expect(links.map((link) => [link.textContent?.trim(), link.getAttribute('href')])).toEqual([
      ['Management body', '/files/f-1'],
      ['Account Management', '/controls/c-ac2'],
    ]);
    expect(item.querySelector('.sub')?.textContent?.trim()).toBe('Digital Operational Resilience Act · DORA (EUR-Lex)');
    expect(item.querySelector('.text')?.textContent?.trim()).toBe('Account approvals implement the management body sign-off.');
    expect(item.querySelector('[data-testid="review-status"]')?.textContent?.trim()).toBe('Pending review');
    expect(element.querySelector('[data-testid="mapping-m-2"] a.title')?.textContent?.trim()).toBe('DORA (EUR-Lex)');
  });

  it('warns when the requirement or the control is not approved yet', () => {
    expect(element.querySelector('[data-testid="mapping-m-1"] [data-testid="mapping-blocked"]')).toBeNull();
    expect(element.querySelector('[data-testid="mapping-m-2"] [data-testid="mapping-blocked"]')?.textContent?.trim()).toBe(
      'Approve the requirement and the control first.',
    );
  });

  it('emits Approve and Reject with a label for the dialog', () => {
    const reviews: ReviewTarget[] = [];
    fixture.componentInstance.review.subscribe((target) => reviews.push(target));

    element.querySelector<HTMLButtonElement>('[data-testid="mapping-m-1"] [data-testid="review-approve"]')!.click();
    element.querySelector<HTMLButtonElement>('[data-testid="mapping-m-2"] [data-testid="review-reject"]')!.click();

    expect(reviews).toEqual([
      { kind: 'mapping', id: 'm-1', label: 'Art. 5(1) ↔ AC-2 Account Management', status: 'APPROVED' },
      { kind: 'mapping', id: 'm-2', label: 'Art. 5(1) ↔ IA-2 Identification', status: 'REJECTED' },
    ]);
  });
});
