import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardAuthority, DashboardRequirement } from '../../../../core/dashboard/dashboard';
import { requirementOptions } from '../../models/requirement-option';
import { RequirementPick, RequirementPicker } from './requirement-picker';

describe('RequirementPicker', () => {
  const requirement = (id: string, provisionRef: string, heading: string | null): DashboardRequirement => ({
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    id,
    provisionRef,
    heading,
    text: null,
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    mappedControls: [],
    children: [],
  });
  const framework = (id: string, name: string, shortName: string | null, requirements: DashboardRequirement[]) => ({
    id,
    name,
    shortName,
    citation: null,
    enabled: true,
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    coverage: { mapped: 0, total: 0 },
    files: [
      {
        id: `file-${id}`,
        title: `${name} file`,
        sourceUrl: null,
        versionLabel: null,
        publicationDate: null,
        ingestionStatus: 'AWAITING_CONTENT' as const,
        contentType: null,
        sizeBytes: null,
        originalFileName: null,
        storedAt: null,
        createdAt: '2026-11-01T09:00:00Z',
        createdBy: 'admin-console',
        coverage: { mapped: 0, total: 0 },
        requirements,
      },
    ],
  });
  const eba: DashboardAuthority = {
    id: 'a-1',
    name: 'European Banking Authority',
    jurisdiction: 'EU',
    enabled: true,
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    frameworks: [
      framework('fw-dora', 'Digital Operational Resilience Act', 'DORA', [requirement('r-51', 'Art. 5(1)', 'Management body'), requirement('r-6', 'Art. 6', null)]),
      framework('fw-mica', 'Markets in Crypto-Assets', null, [requirement('r-9', 'Art. 9', 'Access to systems')]),
    ],
  };

  let fixture: ComponentFixture<RequirementPicker>;
  let element: HTMLElement;
  let picked: RequirementPick[];
  let cancelled: number;

  beforeEach(() => {
    fixture = TestBed.createComponent(RequirementPicker);
    element = fixture.nativeElement as HTMLElement;
    picked = [];
    cancelled = 0;
    fixture.componentInstance.picked.subscribe((pick) => picked.push(pick));
    fixture.componentInstance.cancelled.subscribe(() => cancelled++);
    fixture.componentRef.setInput('options', requirementOptions([eba]));
    fixture.componentRef.setInput('mappedIds', ['r-9']);
    fixture.componentRef.setInput('controlLabel', 'AC-6 Least Privilege');
    fixture.detectChanges();
  });

  function type(selector: string, value: string): void {
    const input = element.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function picks(): string[] {
    return Array.from(element.querySelectorAll('.pick')).map((pick) =>
      ['.tag', 'b', '.sub']
        .map((selector) => pick.querySelector(selector)?.textContent?.trim())
        .filter(Boolean)
        .join(' | '),
    );
  }

  function click(testId: string): void {
    element.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)!.click();
  }

  it('names the control and lists every requirement with its framework and authority', () => {
    expect(element.querySelector('[data-testid="picker-control"]')?.textContent?.trim()).toBe('AC-6 Least Privilege');
    expect(picks()).toEqual([
      'Art. 5(1) | Management body | Digital Operational Resilience Act · European Banking Authority',
      'Art. 6 | Digital Operational Resilience Act · European Banking Authority',
      'Art. 9 | Access to systems | Markets in Crypto-Assets · European Banking Authority · Already mapped',
    ]);
  });

  it('disables the requirements already mapped to the control', () => {
    expect(element.querySelector('[data-testid="pick-Art. 9"]')?.getAttribute('aria-disabled')).toBe('true');
    expect(element.querySelector('[data-testid="pick-Art. 6"]')?.getAttribute('aria-disabled')).toBe('false');

    click('pick-Art. 9');

    expect(picked).toEqual([]);
  });

  it('searches the provision, the heading and the framework names', () => {
    type('#map-search', 'art. 5');
    expect(picks().map((pick) => pick.split(' | ')[0])).toEqual(['Art. 5(1)']);

    type('#map-search', 'ACCESS');
    expect(picks()).toHaveLength(1);

    type('#map-search', 'dora');
    expect(picks()).toHaveLength(2);

    type('#map-search', 'crypto');
    expect(picks()).toHaveLength(1);
  });

  it('says when nothing matches', () => {
    type('#map-search', 'zzz');

    expect(element.querySelector('[data-testid="picker-empty"]')?.textContent?.trim()).toBe('No requirements match “zzz”.');
  });

  it('says when there are no requirements at all', () => {
    fixture.componentRef.setInput('options', []);
    fixture.detectChanges();

    expect(element.querySelector('[data-testid="picker-empty"]')?.textContent?.trim()).toBe('There are no requirements yet. Add them to a file first.');
  });

  it('emits the picked requirement with the trimmed rationale', () => {
    type('#map-rationale', '  Defines the ICT roles.  ');

    click('pick-Art. 5(1)');

    expect(picked).toEqual([{ requirementId: 'r-51', rationale: 'Defines the ICT roles.' }]);
  });

  it('sends a null rationale when it is blank', () => {
    click('pick-Art. 6');

    expect(picked).toEqual([{ requirementId: 'r-6', rationale: null }]);
  });

  it('ignores picks while submitting', () => {
    fixture.componentRef.setInput('submitting', true);
    fixture.detectChanges();

    click('pick-Art. 6');

    expect(picked).toEqual([]);
    expect(element.querySelector('[data-testid="pick-Art. 6"]')?.getAttribute('aria-disabled')).toBe('true');
  });

  it('shows an error', () => {
    fixture.componentRef.setInput('error', 'This control is already mapped to that requirement.');
    fixture.detectChanges();

    expect(element.querySelector('[data-testid="picker-error"]')?.textContent?.trim()).toBe('This control is already mapped to that requirement.');
  });

  it('emits cancelled from Close and from the close button', () => {
    click('picker-cancel');
    click('picker-close');

    expect(cancelled).toBe(2);
  });

  it('clears the search and the rationale on reset and focuses the search on focus', () => {
    type('#map-search', 'dora');
    type('#map-rationale', 'Why');

    fixture.componentInstance.reset();
    fixture.componentInstance.focus();
    fixture.detectChanges();

    const search = element.querySelector<HTMLInputElement>('#map-search')!;
    expect(search.value).toBe('');
    expect(element.querySelector<HTMLTextAreaElement>('#map-rationale')!.value).toBe('');
    expect(picks()).toHaveLength(3);
    expect(document.activeElement).toBe(search);
  });
});
