import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardMappedControl, DashboardRequirement } from '../../../../core/dashboard/dashboard';
import { RequirementReview, RequirementTree } from './requirement-tree';

describe('RequirementTree', () => {
  const mapping: DashboardMappedControl = {
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    mappingId: '9d8c7b6a-0000-4000-8000-000000000001',
    controlId: '2b3c4d5e-0000-4000-8000-000000000001',
    controlRef: 'AC-2',
    title: 'Account Management',
    rationale: null,
  };

  function requirement(provisionRef: string, extra: Partial<DashboardRequirement> = {}): DashboardRequirement {
    return {
      id: `id-${provisionRef}`,
      provisionRef,
      heading: `Heading ${provisionRef}`,
      text: `Text of ${provisionRef}`,
      createdAt: '2026-10-04T09:00:00Z',
      createdBy: 'admin-console',
      status: 'APPROVED',
      reviewedBy: null,
      reviewedAt: null,
      reviewComment: null,
      mappedControls: [],
      children: [],
      ...extra,
    };
  }

  const art51 = requirement('5(1)', { mappedControls: [mapping, { ...mapping, mappingId: 'm2', controlId: 'c2' }] });
  const art52 = requirement('5(2)');
  const art5a = requirement('5(2)(a)');
  const art52WithChild = { ...art52, children: [art5a] };
  const art5 = requirement('5', { children: [art51, art52WithChild] });
  const art6 = requirement('6', { heading: null, text: null, mappedControls: [mapping] });
  const art9 = requirement('9', { children: [requirement('9(1)', { mappedControls: [mapping] })] });

  let fixture: ComponentFixture<RequirementTree>;
  let element: HTMLElement;
  let selected: DashboardRequirement[];

  function render(requirements: DashboardRequirement[], inputs: { selectedId?: string | null; unmappedOnly?: boolean } = {}): void {
    fixture = TestBed.createComponent(RequirementTree);
    element = fixture.nativeElement as HTMLElement;
    selected = [];
    fixture.componentInstance.selected.subscribe((value) => selected.push(value));
    fixture.componentRef.setInput('requirements', requirements);
    fixture.componentRef.setInput('selectedId', inputs.selectedId ?? null);
    fixture.componentRef.setInput('unmappedOnly', inputs.unmappedOnly ?? false);
    fixture.detectChanges();
  }

  function refs(): string[] {
    return Array.from(element.querySelectorAll('[role="treeitem"] .tag')).map((tag) => tag.textContent?.trim() ?? '');
  }

  function node(ref: string): HTMLElement {
    return element.querySelector<HTMLElement>(`[data-testid="node-${ref}"]`)!;
  }

  function press(ref: string, key: string): void {
    node(ref).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    fixture.detectChanges();
  }

  it('shows the top level expanded with tree semantics', () => {
    render([art5, art6]);

    expect(element.querySelector('ul')?.getAttribute('role')).toBe('tree');
    expect(refs()).toEqual(['5', '5(1)', '5(2)', '6']);
    expect(node('5').getAttribute('aria-level')).toBe('1');
    expect(node('5').getAttribute('aria-expanded')).toBe('true');
    expect(node('5(1)').getAttribute('aria-level')).toBe('2');
    expect(node('5(1)').getAttribute('aria-posinset')).toBe('1');
    expect(node('5(1)').getAttribute('aria-setsize')).toBe('2');
    expect(node('5(2)').getAttribute('aria-expanded')).toBe('false');
    expect(node('5(1)').hasAttribute('aria-expanded')).toBe(false);
    expect(node('6').getAttribute('aria-posinset')).toBe('2');
  });

  it('shows the provision, heading, text and mapped-control count', () => {
    render([art5, art6]);

    expect(node('5(1)').querySelector('.heading')?.textContent?.trim()).toBe('Heading 5(1)');
    expect(node('5(1)').querySelector('.node-text')?.textContent?.trim()).toBe('Text of 5(1)');
    const chip = node('5(1)').querySelector('[data-testid="mapped-count"]')!;
    expect(chip.textContent?.replace(/\s+/g, ' ').trim()).toBe('2 mapped controls');
    expect(chip.getAttribute('title')).toBe('2 mapped controls');
    expect(node('6').querySelector('[data-testid="mapped-count"]')?.getAttribute('title')).toBe('1 mapped control');
    expect(node('6').querySelector('.heading')).toBeNull();
    expect(node('6').querySelector('.node-text')).toBeNull();
    expect(node('5(2)').querySelector('[data-testid="mapped-count"]')).toBeNull();
  });

  it('shows the review status of each requirement as a pill', () => {
    render([requirement('7', { status: 'PENDING' }), requirement('8', { status: 'REJECTED' }), art6]);

    const pill = (ref: string) => element.querySelector(`[data-testid="node-${ref}"] [data-testid="review-status"]`);
    expect(pill('7')?.textContent?.trim()).toBe('Pending review');
    expect(pill('7')?.classList.contains('warn')).toBe(true);
    expect(pill('8')?.textContent?.trim()).toBe('Rejected');
    expect(pill('6')?.textContent?.trim()).toBe('Approved');
  });

  it('selects the requirement when its status pill is clicked', () => {
    render([art6]);

    element.querySelector<HTMLElement>('[data-testid="node-6"] [data-testid="review-status"]')!.click();

    expect(selected.map((value) => value.provisionRef)).toEqual(['6']);
  });

  it('expands and collapses a node from its twisty without selecting it', () => {
    render([art5, art6]);

    node('5(2)').querySelector<HTMLElement>('.twisty')!.click();
    fixture.detectChanges();
    expect(refs()).toEqual(['5', '5(1)', '5(2)', '5(2)(a)', '6']);
    expect(node('5(2)(a)').getAttribute('aria-level')).toBe('3');

    node('5').querySelector<HTMLElement>('.twisty')!.click();
    fixture.detectChanges();
    expect(refs()).toEqual(['5', '6']);
    expect(selected).toEqual([]);
  });

  it('selects a requirement on click and marks the selected one', () => {
    render([art5, art6], { selectedId: art6.id });

    expect(node('6').getAttribute('aria-selected')).toBe('true');
    expect(node('5').getAttribute('aria-selected')).toBe('false');

    node('5(1)').click();

    expect(selected).toEqual([art51]);
  });

  it('keeps one node in the tab order: the selected one, or the first', () => {
    render([art5, art6]);
    expect(node('5').getAttribute('tabindex')).toBe('0');
    expect(node('6').getAttribute('tabindex')).toBe('-1');

    render([art5, art6], { selectedId: art6.id });
    expect(node('6').getAttribute('tabindex')).toBe('0');
    expect(node('5').getAttribute('tabindex')).toBe('-1');
  });

  it('moves the focus with the arrow keys, Home and End', () => {
    render([art5, art6]);

    press('5', 'ArrowDown');
    expect(document.activeElement).toBe(node('5(1)'));
    expect(node('5(1)').getAttribute('tabindex')).toBe('0');

    press('5(1)', 'End');
    expect(document.activeElement).toBe(node('6'));

    press('6', 'ArrowUp');
    expect(document.activeElement).toBe(node('5(2)'));

    press('5(2)', 'Home');
    expect(document.activeElement).toBe(node('5'));

    press('5', 'ArrowUp');
    expect(document.activeElement).toBe(node('5'));
  });

  it('expands with ArrowRight, then moves into the children', () => {
    render([art5, art6]);
    node('5(2)').focus();

    press('5(2)', 'ArrowRight');
    expect(refs()).toContain('5(2)(a)');
    expect(document.activeElement).toBe(node('5(2)'));

    press('5(2)', 'ArrowRight');
    expect(document.activeElement).toBe(node('5(2)(a)'));

    press('5(2)(a)', 'ArrowRight');
    expect(document.activeElement).toBe(node('5(2)(a)'));
  });

  it('collapses with ArrowLeft, then moves to the parent', () => {
    render([art5, art6]);

    press('5(1)', 'ArrowLeft');
    expect(document.activeElement).toBe(node('5'));

    press('5', 'ArrowLeft');
    expect(refs()).toEqual(['5', '6']);

    press('5', 'ArrowLeft');
    expect(document.activeElement).toBe(node('5'));
  });

  it('selects with Enter and Space and ignores other keys', () => {
    render([art5, art6]);

    press('6', 'Enter');
    press('5', ' ');
    press('5', 'a');

    expect(selected).toEqual([art6, art5]);
  });

  it('shows only unmapped lowest-level provisions and their ancestors, all expanded, with Unmapped only', () => {
    render([art5, art6, art9], { unmappedOnly: true });

    expect(refs()).toEqual(['5', '5(2)', '5(2)(a)']);
    expect(node('5').getAttribute('aria-expanded')).toBe('true');
    expect(node('5(2)').getAttribute('aria-expanded')).toBe('true');
    expect(node('5(2)(a)').hasAttribute('aria-expanded')).toBe(false);
  });

  it('expands every level and ignores collapsing while Unmapped only is on', () => {
    const deep = requirement('7', { children: [requirement('7(1)', { children: [requirement('7(1)(a)')] })] });
    render([deep], { unmappedOnly: true });
    expect(refs()).toEqual(['7', '7(1)', '7(1)(a)']);

    node('7').querySelector<HTMLElement>('.twisty')!.click();
    fixture.detectChanges();
    press('7(1)', 'ArrowLeft');

    expect(refs()).toEqual(['7', '7(1)', '7(1)(a)']);
    expect(document.activeElement).toBe(node('7'));
  });

  it('emits the requirement to remove from its delete button and the Delete key without selecting it', () => {
    render([art5, art6]);
    const removed: DashboardRequirement[] = [];
    fixture.componentInstance.remove.subscribe((value) => removed.push(value));

    const button = node('5(1)').querySelector<HTMLButtonElement>('[data-testid="delete-5(1)"]')!;
    expect(button.getAttribute('aria-label')).toBe('Delete 5(1)');
    expect(button.getAttribute('tabindex')).toBe('-1');
    button.click();
    press('6', 'Delete');

    expect(removed).toEqual([art51, art6]);
    expect(selected).toEqual([]);
  });

  it('emits the requirement to edit from its edit button and the e key without selecting it', () => {
    render([art5, art6]);
    const edited: DashboardRequirement[] = [];
    const removed: DashboardRequirement[] = [];
    fixture.componentInstance.edit.subscribe((value) => edited.push(value));
    fixture.componentInstance.remove.subscribe((value) => removed.push(value));

    const button = node('5(1)').querySelector<HTMLButtonElement>('[data-testid="edit-5(1)"]')!;
    expect(button.getAttribute('aria-label')).toBe('Edit 5(1)');
    expect(button.getAttribute('tabindex')).toBe('-1');
    button.click();
    press('6', 'e');

    expect(edited).toEqual([art51, art6]);
    expect(removed).toEqual([]);
    expect(selected).toEqual([]);
  });

  it('emits Approve and Reject for a pending requirement from its buttons and the a and r keys without selecting it', () => {
    const pending = requirement('7', { status: 'PENDING' });
    render([pending, art6]);
    const reviews: RequirementReview[] = [];
    fixture.componentInstance.review.subscribe((value) => reviews.push(value));

    const approve = node('7').querySelector<HTMLButtonElement>('[data-testid="review-approve"]')!;
    expect(approve.getAttribute('aria-label')).toBe('Approve 7');
    expect(approve.getAttribute('tabindex')).toBe('-1');
    approve.click();
    node('7').querySelector<HTMLButtonElement>('[data-testid="review-reject"]')!.click();
    press('7', 'a');
    press('7', 'r');

    expect(reviews).toEqual([
      { requirement: pending, status: 'APPROVED' },
      { requirement: pending, status: 'REJECTED' },
      { requirement: pending, status: 'APPROVED' },
      { requirement: pending, status: 'REJECTED' },
    ]);
    expect(selected).toEqual([]);
  });

  it('offers no review buttons or keys for a decided requirement', () => {
    render([art6]);
    const reviews: RequirementReview[] = [];
    fixture.componentInstance.review.subscribe((value) => reviews.push(value));
    const event = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true });

    node('6').dispatchEvent(event);

    expect(node('6').querySelector('[data-testid="review-actions"]')).toBeNull();
    expect(reviews).toEqual([]);
    expect(event.defaultPrevented).toBe(false);
  });

  it('leaves e with a modifier to the browser', () => {
    render([art5, art6]);
    const edited: DashboardRequirement[] = [];
    fixture.componentInstance.edit.subscribe((value) => edited.push(value));
    const event = new KeyboardEvent('keydown', { key: 'e', metaKey: true, bubbles: true, cancelable: true });

    node('6').dispatchEvent(event);

    expect(edited).toEqual([]);
    expect(event.defaultPrevented).toBe(false);
  });

  it('expands a node on request', () => {
    render([art5, art6]);

    fixture.componentInstance.expand(art52.id);
    fixture.detectChanges();

    expect(refs()).toEqual(['5', '5(1)', '5(2)', '5(2)(a)', '6']);
  });

  it('renders nothing when there are no requirements', () => {
    render([]);

    expect(element.querySelectorAll('[role="treeitem"]').length).toBe(0);
  });
});
