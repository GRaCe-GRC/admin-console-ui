import { Dashboard, DashboardControl } from '../../../core/dashboard/dashboard';
import { allControls } from './mapping';

describe('allControls', () => {
  function control(controlRef: string, enhancements: DashboardControl[] = []): DashboardControl {
    return {
      status: 'APPROVED',
      reviewedBy: null,
      reviewedAt: null,
      reviewComment: null,
      id: `id-${controlRef}`,
      controlRef,
      title: `Title ${controlRef}`,
      statement: null,
      createdAt: '2026-10-05T09:00:00Z',
      createdBy: 'admin-console',
      mappedRequirements: [],
      enhancements,
    };
  }

  it('is empty without a dashboard', () => {
    expect(allControls(null)).toEqual([]);
  });

  it('collects the controls of every group, child group, enhancement and the ungrouped ones, sorted by reference', () => {
    const dashboard: Dashboard = {
      authorities: [],
      controlGroups: [
        {
          id: 'g-ac',
          groupRef: 'AC',
          title: 'Access Control',
          createdAt: '2026-10-05T09:00:00Z',
          createdBy: 'admin-console',
          controls: [control('AC-10'), control('AC-2', [control('AC-2(1)')])],
          children: [
            { id: 'g-ia', groupRef: 'IA', title: 'Identification', createdAt: '2026-10-05T09:00:00Z', createdBy: 'admin-console', controls: [control('IA-2')], children: [] },
          ],
        },
      ],
      ungroupedControls: [control('AB-1')],
    };

    expect(allControls(dashboard).map((value) => value.controlRef)).toEqual(['AB-1', 'AC-2', 'AC-2(1)', 'AC-10', 'IA-2']);
  });
});
