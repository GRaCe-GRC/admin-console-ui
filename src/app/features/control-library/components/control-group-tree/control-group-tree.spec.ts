import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardControl, DashboardControlGroup } from '../../../../core/dashboard/dashboard';
import { groupRows } from '../../models/control-tree';
import { ControlGroupTree } from './control-group-tree';

describe('ControlGroupTree', () => {
  const control = (controlRef: string, enhancements: DashboardControl[] = []): DashboardControl => ({
    status: 'APPROVED',
    reviewedBy: null,
    reviewedAt: null,
    reviewComment: null,
    id: `c-${controlRef}`,
    controlRef,
    title: controlRef,
    statement: null,
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    mappedRequirements: [],
    enhancements,
  });
  const ac1: DashboardControlGroup = {
    id: 'g-ac1',
    groupRef: 'AC.1',
    title: 'Account policies',
    createdAt: '2026-11-01T09:00:00Z',
    createdBy: 'admin-console',
    controls: [control('AC-1')],
    children: [],
  };
  const ac: DashboardControlGroup = { ...ac1, id: 'g-ac', groupRef: 'AC', title: 'Access Control', controls: [control('AC-2'), control('AC-6', [control('AC-6(1)')])], children: [ac1] };
  const ia: DashboardControlGroup = { ...ac1, id: 'g-ia', groupRef: 'IA', title: 'Identification and Authentication', controls: [], children: [] };

  let fixture: ComponentFixture<ControlGroupTree>;
  let element: HTMLElement;

  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  function render(groups: DashboardControlGroup[], selectedId: string | null = null, ungroupedCount = 0): void {
    fixture = TestBed.createComponent(ControlGroupTree);
    fixture.componentRef.setInput('groups', groupRows(groups));
    fixture.componentRef.setInput('selectedId', selectedId);
    fixture.componentRef.setInput('ungroupedCount', ungroupedCount);
    fixture.detectChanges();
    element = fixture.nativeElement as HTMLElement;
  }

  function node(testId: string): HTMLElement {
    return element.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!;
  }

  it('lists the groups with nested groups indented under their parent', () => {
    render([ac, ia]);

    const items = Array.from(element.querySelectorAll<HTMLElement>('.tree li'));
    expect(items.map((item) => [item.querySelector('.tag')?.textContent?.trim(), item.style.paddingLeft])).toEqual([
      ['AC', '0px'],
      ['AC.1', '22px'],
      ['IA', '0px'],
    ]);
    expect(node('group-AC').querySelector('.heading')?.textContent?.trim()).toBe('Access Control');
  });

  it('counts the controls of each group, enhancements included', () => {
    render([ac, ia]);

    expect(node('group-AC').querySelector('.count-chip')?.textContent?.trim()).toBe('3');
    expect(node('group-AC').querySelector('.count-chip')?.getAttribute('aria-label')).toBe('3 controls');
    expect(node('group-AC.1').querySelector('.count-chip')?.getAttribute('aria-label')).toBe('1 control');
    expect(node('group-IA').querySelector('.count-chip')?.textContent?.trim()).toBe('0');
  });

  it('links each group to its place in the library and marks the selected one', () => {
    render([ac, ia], 'g-ac1');

    expect(node('group-AC').querySelector('a')?.getAttribute('href')).toBe('/control-library/g-ac');
    expect(node('group-AC.1').querySelector('a')?.getAttribute('aria-current')).toBe('page');
    expect(element.querySelectorAll('a[aria-current="page"]')).toHaveLength(1);
    expect(node('group-AC.1').querySelector('.node')?.classList).toContain('selected');
  });

  it('adds an entry for the ungrouped controls when there are some', () => {
    render([ia], 'ungrouped', 2);

    const ungrouped = node('group-ungrouped');
    expect(ungrouped.querySelector('.heading')?.textContent?.trim()).toBe('Ungrouped controls');
    expect(ungrouped.querySelector('.count-chip')?.getAttribute('aria-label')).toBe('2 controls');
    expect(ungrouped.querySelector('a')?.getAttribute('href')).toBe('/control-library/ungrouped');
    expect(ungrouped.querySelector('a')?.getAttribute('aria-current')).toBe('page');
  });

  it('hides the ungrouped entry when every control has a group', () => {
    render([ia]);

    expect(element.querySelector('[data-testid="group-ungrouped"]')).toBeNull();
  });

  it('shows an empty state without groups or ungrouped controls', () => {
    render([]);

    expect(node('groups-empty').textContent?.trim()).toBe('No control groups yet. Use the + button to add one.');
    expect(element.querySelector('.tree')).toBeNull();
  });

  it('emits the group to delete from its delete button', () => {
    render([ac, ia]);
    const removed: DashboardControlGroup[] = [];
    fixture.componentInstance.remove.subscribe((group) => removed.push(group));

    const button = node('delete-group-AC.1') as HTMLButtonElement;
    expect(button.getAttribute('aria-label')).toBe('Delete AC.1 Account policies');
    button.click();

    expect(removed).toEqual([ac1]);
    expect(node('group-ungrouped')).toBeNull();
  });

  it('offers no delete button for the ungrouped entry', () => {
    render([], null, 1);

    expect(node('group-ungrouped').querySelector('button')).toBeNull();
  });

  it('shows only the ungrouped entry when there are no groups', () => {
    render([], null, 1);

    expect(element.querySelector('[data-testid="groups-empty"]')).toBeNull();
    expect(node('group-ungrouped').querySelector('.count-chip')?.getAttribute('aria-label')).toBe('1 control');
  });

  it('emits the group to edit from its edit button', () => {
    render([ac, ia]);
    const edited: DashboardControlGroup[] = [];
    fixture.componentInstance.edit.subscribe((group) => edited.push(group));

    const button = node('edit-group-AC.1') as HTMLButtonElement;
    expect(button.getAttribute('aria-label')).toBe('Edit AC.1 Account policies');
    button.click();

    expect(edited).toEqual([ac1]);
  });
});
