import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardCoverage } from '../../../../core/dashboard/dashboard';
import { CoverageBar } from './coverage-bar';

describe('CoverageBar', () => {
  let fixture: ComponentFixture<CoverageBar>;
  let element: HTMLElement;

  function render(coverage: DashboardCoverage, big = false): void {
    fixture = TestBed.createComponent(CoverageBar);
    fixture.componentRef.setInput('coverage', coverage);
    fixture.componentRef.setInput('big', big);
    fixture.detectChanges();
    element = fixture.nativeElement as HTMLElement;
  }

  it('shows the share of mapped provisions as a bar, a percentage and mapped/total', () => {
    render({ mapped: 1, total: 3 });

    const coverage = element.querySelector<HTMLElement>('[data-testid="coverage"]')!;
    expect(coverage.querySelector('b')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('33% 1/3');
    expect(coverage.querySelector<HTMLElement>('.bar i')!.style.width).toBe('33%');
    expect(coverage.getAttribute('title')).toBe('1 of 3 approved provisions have an approved mapping to an approved control');
  });

  it('shows a full bar when every provision is mapped', () => {
    render({ mapped: 4, total: 4 });

    expect(element.querySelector<HTMLElement>('.bar i')!.style.width).toBe('100%');
  });

  it('says there are no provisions instead of a bar when the total is 0', () => {
    render({ mapped: 0, total: 0 });

    expect(element.querySelector('[data-testid="no-provisions"]')?.textContent?.trim()).toBe('No provisions yet');
    expect(element.querySelector('[data-testid="coverage"]')).toBeNull();
  });

  it('is compact by default and spans its container when big', () => {
    render({ mapped: 1, total: 3 });
    expect(element.classList).not.toContain('big');

    render({ mapped: 1, total: 3 }, true);
    expect(element.classList).toContain('big');
  });
});
