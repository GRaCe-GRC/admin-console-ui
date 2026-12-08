import { Dashboard, DashboardControl, DashboardControlGroup } from '../../../core/dashboard/dashboard';

export interface CreateMappingRequest {
  requirementId: string;
  controlId: string;
  rationale: string | null;
}

export interface UpdateMappingRequest {
  rationale: string | null;
}

export function allControls(dashboard: Dashboard | null): DashboardControl[] {
  if (!dashboard) {
    return [];
  }
  const withEnhancements = (controls: DashboardControl[]): DashboardControl[] =>
    controls.flatMap((control) => [control, ...withEnhancements(control.enhancements)]);
  const ofGroups = (groups: DashboardControlGroup[]): DashboardControl[] =>
    groups.flatMap((group) => [...withEnhancements(group.controls), ...ofGroups(group.children)]);
  return [...ofGroups(dashboard.controlGroups), ...withEnhancements(dashboard.ungroupedControls)].sort((a, b) =>
    a.controlRef.localeCompare(b.controlRef, undefined, { numeric: true }),
  );
}
