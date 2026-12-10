import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardMappedControl, DashboardRequirement } from '../../../../core/dashboard/dashboard';
import { ReviewTarget } from '../../../../shared/review/review-status';
import { MappedControlsPanel } from './mapped-controls-panel';

describe('MappedControlsPanel', () => {
  const ac2: DashboardMappedControl = {
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    mappingId: '9d8c7b6a-0000-4000-8000-000000000001',
    controlId: '2b3c4d5e-0000-4000-8000-000000000001',
    controlRef: 'AC-2',
    title: 'Account Management',
    rationale: 'Account approvals implement authorization of access.',
  };
  const ia2: DashboardMappedControl = { ...ac2, mappingId: 'm2', controlId: 'c-ia2', controlRef: 'IA-2', title: 'Identification', rationale: null };
  const article: DashboardRequirement = {
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    id: '1a2b3c4d-0000-4000-8000-000000000001',
    provisionRef: 'Art. 5(1)',
    heading: 'Management body responsibility',
    text: 'The management body shall define and approve...',
    createdAt: '2026-10-04T09:00:00Z',
    createdBy: 'admin-console',
    mappedControls: [ac2, ia2],
    children: [],
  };

  let fixture: ComponentFixture<MappedControlsPanel>;
  let element: HTMLElement;

  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  function render(requirement: DashboardRequirement | null, inputs: { removingId?: string | null; error?: string | null } = {}): void {
    fixture = TestBed.createComponent(MappedControlsPanel);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('requirement', requirement);
    fixture.componentRef.setInput('removingId', inputs.removingId ?? null);
    fixture.componentRef.setInput('error', inputs.error ?? null);
    fixture.detectChanges();
  }

  function text(testId: string): string | undefined {
    return element.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  it('asks to select a requirement when none is selected', () => {
    render(null);

    expect(text('panel-empty')).toBe('Select a requirement to see and map its controls.');
    expect(element.querySelector('[data-testid="map-open"]')).toBeNull();
  });

  it('shows the review status of the requirement, who decided, when and the comment', () => {
    render({ ...article, status: 'REJECTED', reviewedBy: 'admin-console', reviewedAt: '2026-12-10T09:30:00Z', reviewComment: 'Quoted from the draft.' });

    expect(element.querySelector('[data-testid="panel-review"] [data-testid="review-status"]')?.textContent?.trim()).toBe('Rejected');
    expect(text('review-by')).toBe('Rejected by admin-console on 10 Dec 2026, 09:30 UTC');
    expect(text('review-comment')).toBe('Quoted from the draft.');
  });

  it('says a requirement entered by hand has no review yet', () => {
    render(article);

    expect(element.querySelector('[data-testid="panel-review"] [data-testid="review-status"]')?.textContent?.trim()).toBe('Approved');
    expect(text('review-none')).toBe('No review recorded yet');
  });

  it('shows the status of each mapped control and the latest review once there is one', () => {
    render({ ...article, mappedControls: [{ ...ac2, status: 'PENDING' }, { ...ia2, status: 'APPROVED', reviewedBy: 'admin-console', reviewedAt: '2026-12-10T10:00:00Z', reviewComment: null }] });

    const review = (ref: string, testId: string) =>
      element.querySelector(`[data-testid="mapping-${ref}"] .map-review [data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim();
    expect(review('AC-2', 'review-status')).toBe('Pending review');
    expect(review('AC-2', 'review-details')).toBeUndefined();
    expect(review('IA-2', 'review-status')).toBe('Approved');
    expect(review('IA-2', 'review-by')).toBe('Approved by admin-console on 10 Dec 2026, 10:00 UTC');
  });

  it('shows the requirement and its mapped controls with their rationale', () => {
    render(article);

    expect(text('panel-count')).toBe('2 controls');
    expect(text('panel-requirement')).toBe('Art. 5(1) Management body responsibility');
    expect(element.querySelector('.req-text')?.textContent?.trim()).toBe('The management body shall define and approve...');
    const first = element.querySelector('[data-testid="mapping-AC-2"]')!;
    expect(first.querySelector('.tag')?.textContent?.trim()).toBe('AC-2');
    expect(first.querySelector('.r')?.textContent?.trim()).toBe('Account approvals implement authorization of access.');
    expect(element.querySelector('[data-testid="mapping-IA-2"] .r')?.textContent?.trim()).toBe('No rationale recorded');
  });

  it('links each control title to the control page', () => {
    render(article);

    const link = element.querySelector<HTMLAnchorElement>('[data-testid="mapping-AC-2"] a')!;
    expect(link.textContent?.trim()).toBe('Account Management');
    expect(link.getAttribute('href')).toBe('/controls/2b3c4d5e-0000-4000-8000-000000000001');
  });

  it('uses the singular for one control and leaves out a missing heading and text', () => {
    render({ ...article, heading: null, text: null, mappedControls: [ac2] });

    expect(text('panel-count')).toBe('1 control');
    expect(text('panel-requirement')).toBe('Art. 5(1)');
    expect(element.querySelector('.req-text')).toBeNull();
  });

  it('says when no control is mapped yet', () => {
    render({ ...article, mappedControls: [] });

    expect(text('panel-count')).toBe('0 controls');
    expect(text('no-mappings')).toBe('No controls mapped to this requirement yet.');
  });

  it('emits mapControl from the Map control button', () => {
    render(article);
    let opened = 0;
    fixture.componentInstance.mapControl.subscribe(() => opened++);

    element.querySelector<HTMLButtonElement>('[data-testid="map-open"]')!.click();

    expect(opened).toBe(1);
  });

  it('emits the mapping to remove and disables it while it is being removed', () => {
    render(article, { removingId: ia2.mappingId });
    const removed: DashboardMappedControl[] = [];
    fixture.componentInstance.remove.subscribe((value) => removed.push(value));

    const button = element.querySelector<HTMLButtonElement>('[data-testid="unmap-AC-2"]')!;
    expect(button.getAttribute('aria-label')).toBe('Remove AC-2 from Art. 5(1)');
    button.click();

    expect(removed).toEqual([ac2]);
    expect(element.querySelector<HTMLButtonElement>('[data-testid="unmap-IA-2"]')!.disabled).toBe(true);
  });

  it('emits the mapping to edit from its edit button', () => {
    render(article);
    const edited: DashboardMappedControl[] = [];
    fixture.componentInstance.edit.subscribe((mapping) => edited.push(mapping));

    const button = element.querySelector<HTMLButtonElement>('[data-testid="edit-mapping-IA-2"]')!;
    expect(button.getAttribute('aria-label')).toBe('Edit the rationale of IA-2 for Art. 5(1)');
    button.click();

    expect(edited).toEqual([ia2]);
  });

  it('emits the requirement and mapping reviews with a label for the dialog', () => {
    render({ ...article, status: 'PENDING', mappedControls: [{ ...ac2, status: 'PENDING' }, { ...ia2, status: 'REJECTED' }] });
    const reviews: ReviewTarget[] = [];
    fixture.componentInstance.review.subscribe((value) => reviews.push(value));

    const button = (selector: string, testId: string) => element.querySelector<HTMLButtonElement>(`${selector} [data-testid="${testId}"]`)!;
    expect(button('[data-testid="panel-review"]', 'review-approve').getAttribute('aria-label')).toBe('Approve Art. 5(1) Management body responsibility');
    button('[data-testid="panel-review"]', 'review-approve').click();
    button('[data-testid="mapping-AC-2"]', 'review-reject').click();
    button('[data-testid="mapping-IA-2"]', 'review-reopen').click();

    expect(reviews).toEqual([
      { kind: 'requirement', id: article.id, label: 'Art. 5(1) Management body responsibility', status: 'APPROVED' },
      { kind: 'mapping', id: ac2.mappingId, label: 'Art. 5(1) ↔ AC-2 Account Management', status: 'REJECTED' },
      { kind: 'mapping', id: 'm2', label: 'Art. 5(1) ↔ IA-2 Identification', status: 'PENDING' },
    ]);
  });

  it('shows an error', () => {
    render(article, { error: 'The mapping could not be removed. Try again later.' });

    expect(text('panel-error')).toBe('The mapping could not be removed. Try again later.');
  });
});
