import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardAuthority, DashboardFile, DashboardFramework, DashboardRequirement } from '../../../../core/dashboard/dashboard';
import { ReviewTarget } from '../../../../shared/review/review-status';
import { PendingFramework } from '../../models/review-queue';
import { PendingRequirements } from './pending-requirements';

describe('PendingRequirements', () => {
  const art51: DashboardRequirement = {
    status: 'PENDING',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    id: 'r-51',
    provisionRef: 'Art. 5(1)',
    heading: 'Management body',
    text: 'The management body shall define and approve the ICT risk framework.',
    createdAt: '2026-12-01T09:00:00Z',
    createdBy: 'regulatory-engine',
    mappedControls: [],
    children: [],
  };
  const art9 = { ...art51, id: 'r-9', provisionRef: 'Art. 9', heading: null, text: null };
  const lex = { id: 'f-1', title: 'DORA (EUR-Lex)' } as DashboardFile;
  const dora = { id: 'fw-1', name: 'Digital Operational Resilience Act' } as DashboardFramework;
  const eba = { id: 'a-1', name: 'European Banking Authority' } as DashboardAuthority;
  const frameworks: PendingFramework[] = [{ authority: eba, framework: dora, files: [{ file: lex, requirements: [art51, art9] }] }];

  let fixture: ComponentFixture<PendingRequirements>;
  let element: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(PendingRequirements);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('frameworks', frameworks);
    fixture.detectChanges();
  });

  it('groups the requirements by framework and file, with links to them', () => {
    const block = element.querySelector('[data-testid="framework-fw-1"]')!;

    expect(block.querySelector('h3 a')?.textContent?.trim()).toBe('Digital Operational Resilience Act');
    expect(block.querySelector('h3 a')?.getAttribute('href')).toBe('/frameworks/fw-1');
    expect(block.querySelector('.block-head .sub')?.textContent?.trim()).toBe('European Banking Authority');
    expect(block.querySelector('[data-testid="file-f-1"] a')?.getAttribute('href')).toBe('/files/f-1');
    expect(Array.from(block.querySelectorAll('.item .tag')).map((tag) => tag.textContent?.trim())).toEqual(['Art. 5(1)', 'Art. 9']);
  });

  it('shows each requirement with its heading, text and status, linked to its file page', () => {
    const item = element.querySelector('[data-testid="requirement-Art. 5(1)"]')!;

    expect(item.querySelector('a.title')?.textContent?.trim()).toBe('Management body');
    expect(item.querySelector('a.title')?.getAttribute('href')).toBe('/files/f-1');
    expect(item.querySelector('.text')?.textContent?.trim()).toBe('The management body shall define and approve the ICT risk framework.');
    expect(item.querySelector('[data-testid="review-status"]')?.textContent?.trim()).toBe('Pending review');
    expect(element.querySelector('[data-testid="requirement-Art. 9"] a.title')?.textContent?.trim()).toBe('Open in the file');
  });

  it('emits Approve and Reject with a label for the dialog, and offers no Reopen', () => {
    const reviews: ReviewTarget[] = [];
    fixture.componentInstance.review.subscribe((target) => reviews.push(target));

    element.querySelector<HTMLButtonElement>('[data-testid="requirement-Art. 5(1)"] [data-testid="review-approve"]')!.click();
    element.querySelector<HTMLButtonElement>('[data-testid="requirement-Art. 9"] [data-testid="review-reject"]')!.click();

    expect(reviews).toEqual([
      { kind: 'requirement', id: 'r-51', label: 'Art. 5(1) Management body', status: 'APPROVED' },
      { kind: 'requirement', id: 'r-9', label: 'Art. 9', status: 'REJECTED' },
    ]);
    expect(element.querySelector('[data-testid="review-reopen"]')).toBeNull();
  });
});
