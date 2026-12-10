import { DashboardControl, DashboardControlGroup } from '../../../core/dashboard/dashboard';
import { controlEntries, controlRows, groupRows, subtreeIds } from './control-tree';

describe('control tree', () => {
  function control(controlRef: string, enhancements: DashboardControl[] = []): DashboardControl {
    return {
      status: 'APPROVED',
      reviewedBy: null,
      reviewedAt: null,
      reviewComment: null,
      id: controlRef,
      controlRef,
      title: controlRef,
      statement: null,
      createdAt: '2026-11-01T09:00:00Z',
      createdBy: 'admin-console',
      mappedRequirements: [],
      enhancements,
    };
  }

  function group(groupRef: string, children: DashboardControlGroup[] = []): DashboardControlGroup {
    return { id: groupRef, groupRef, title: groupRef, createdAt: '2026-11-01T09:00:00Z', createdBy: 'admin-console', controls: [], children };
  }

  it('lists nested groups depth first with their depth', () => {
    const rows = groupRows([group('AC', [group('AC.1', [group('AC.1.a')]), group('AC.2')]), group('IA')]);

    expect(rows.map((row) => [row.group.groupRef, row.depth, row.parent?.groupRef ?? null])).toEqual([
      ['AC', 0, null],
      ['AC.1', 1, 'AC'],
      ['AC.1.a', 2, 'AC.1'],
      ['AC.2', 1, 'AC'],
      ['IA', 0, null],
    ]);
  });

  it('lists enhancements right under the control they enhance', () => {
    const ac6 = control('AC-6', [control('AC-6(1)', [control('AC-6(1)(a)')]), control('AC-6(2)')]);
    const rows = controlRows([control('AC-2'), ac6]);

    expect(rows.map((row) => [row.control.controlRef, row.depth, row.parent?.controlRef ?? null])).toEqual([
      ['AC-2', 0, null],
      ['AC-6', 0, null],
      ['AC-6(1)', 1, 'AC-6'],
      ['AC-6(1)(a)', 2, 'AC-6(1)'],
      ['AC-6(2)', 1, 'AC-6'],
    ]);
  });

  it('returns no rows for empty lists', () => {
    expect(groupRows([])).toEqual([]);
    expect(controlRows([])).toEqual([]);
  });

  it('lists every control with its group, enhancements and ungrouped controls included', () => {
    const ac6 = control('AC-6', [control('AC-6(1)')]);
    const ac1 = { ...group('AC.1'), controls: [control('AC-1')] };
    const ac = { ...group('AC', [ac1]), controls: [ac6] };
    const entries = controlEntries([ac], [control('PM-1')]);

    expect(entries.map((entry) => [entry.control.controlRef, entry.group?.groupRef ?? null, entry.parent?.controlRef ?? null])).toEqual([
      ['AC-6', 'AC', null],
      ['AC-6(1)', 'AC', 'AC-6'],
      ['AC-1', 'AC.1', null],
      ['PM-1', null, null],
    ]);
  });

  it('collects a node and everything below it at any depth', () => {
    const ac = group('AC', [group('AC.1', [group('AC.1.a')]), group('AC.2')]);
    const ac6 = control('AC-6', [control('AC-6(1)', [control('AC-6(1)(a)')])]);

    expect([...subtreeIds(ac, (node) => node.children)]).toEqual(['AC', 'AC.1', 'AC.2', 'AC.1.a']);
    expect([...subtreeIds(ac.children[1], (node) => node.children)]).toEqual(['AC.2']);
    expect([...subtreeIds(ac6, (node) => node.enhancements)]).toEqual(['AC-6', 'AC-6(1)', 'AC-6(1)(a)']);
  });

  it('visits a node seen twice only once', () => {
    const shared = group('AC.1');
    const ac = group('AC', [shared, shared]);

    expect([...subtreeIds(ac, (node) => node.children)]).toEqual(['AC', 'AC.1']);
  });
});
