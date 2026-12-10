import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardControl, DashboardControlGroup } from '../../../../core/dashboard/dashboard';
import { ReviewTarget } from '../../../../shared/review/review-status';
import { PendingControls } from './pending-controls';

describe('PendingControls', () => {
  const ac61: DashboardControl = {
    status: 'PENDING',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    id: 'c-ac61',
    controlRef: 'AC-6(1)',
    title: 'Authorize Access to Security Functions',
    statement: 'Authorize access to security functions.',
    createdAt: '2026-12-01T09:00:00Z',
    createdBy: 'regulatory-engine',
    mappedRequirements: [],
    enhancements: [],
  };
  const pm1 = { ...ac61, id: 'c-pm1', controlRef: 'PM-1', title: 'Program Plan', statement: null };
  const ac = { id: 'g-ac', groupRef: 'AC', title: 'Access Control' } as DashboardControlGroup;

  let fixture: ComponentFixture<PendingControls>;
  let element: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(PendingControls);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('groups', [
      { group: ac, controls: [ac61] },
      { group: null, controls: [pm1] },
    ]);
    fixture.detectChanges();
  });

  it('groups the controls by group, ungrouped last, with links to the library', () => {
    expect(element.querySelector('[data-testid="group-AC"] h3')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('AC Access Control');
    expect(element.querySelector('[data-testid="group-AC"] h3 a')?.getAttribute('href')).toBe('/control-library/g-ac');
    expect(element.querySelector('[data-testid="group-ungrouped"] h3 a')?.textContent?.trim()).toBe('Ungrouped controls');
    expect(element.querySelector('[data-testid="group-ungrouped"] h3 a')?.getAttribute('href')).toBe('/control-library/ungrouped');
  });

  it('shows each control with its statement and status, linked to its page', () => {
    const item = element.querySelector('[data-testid="control-AC-6(1)"]')!;

    expect(item.querySelector('a.title')?.textContent?.trim()).toBe('Authorize Access to Security Functions');
    expect(item.querySelector('a.title')?.getAttribute('href')).toBe('/controls/c-ac61');
    expect(item.querySelector('.text')?.textContent?.trim()).toBe('Authorize access to security functions.');
    expect(item.querySelector('[data-testid="review-status"]')?.textContent?.trim()).toBe('Pending review');
    expect(element.querySelector('[data-testid="control-PM-1"] .text')).toBeNull();
  });

  it('emits Approve and Reject with a label for the dialog', () => {
    const reviews: ReviewTarget[] = [];
    fixture.componentInstance.review.subscribe((target) => reviews.push(target));

    element.querySelector<HTMLButtonElement>('[data-testid="control-AC-6(1)"] [data-testid="review-approve"]')!.click();
    element.querySelector<HTMLButtonElement>('[data-testid="control-PM-1"] [data-testid="review-reject"]')!.click();

    expect(reviews).toEqual([
      { kind: 'control', id: 'c-ac61', label: 'AC-6(1) Authorize Access to Security Functions', status: 'APPROVED' },
      { kind: 'control', id: 'c-pm1', label: 'PM-1 Program Plan', status: 'REJECTED' },
    ]);
  });
});
