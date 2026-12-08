import { DashboardControl, DashboardControlGroup } from '../../../core/dashboard/dashboard';

export const UNGROUPED = 'ungrouped';

export interface GroupRow {
  group: DashboardControlGroup;
  depth: number;
}

export interface ControlRow {
  control: DashboardControl;
  depth: number;
  parent: DashboardControl | null;
}

export function groupRows(groups: DashboardControlGroup[]): GroupRow[] {
  const rows: GroupRow[] = groups.map((group) => ({ group, depth: 0 }));
  for (let i = 0; i < rows.length; i++) {
    const { group, depth } = rows[i];
    rows.splice(i + 1, 0, ...group.children.map((child) => ({ group: child, depth: depth + 1 })));
  }
  return rows;
}

export function controlRows(controls: DashboardControl[]): ControlRow[] {
  const rows: ControlRow[] = controls.map((control) => ({ control, depth: 0, parent: null }));
  for (let i = 0; i < rows.length; i++) {
    const { control, depth } = rows[i];
    rows.splice(i + 1, 0, ...control.enhancements.map((enhancement) => ({ control: enhancement, depth: depth + 1, parent: control })));
  }
  return rows;
}

export interface ControlEntry extends ControlRow {
  group: DashboardControlGroup | null;
}

export function controlEntries(groups: DashboardControlGroup[], ungroupedControls: DashboardControl[]): ControlEntry[] {
  return [
    ...groupRows(groups).flatMap(({ group }) => controlRows(group.controls).map((row) => ({ ...row, group }))),
    ...controlRows(ungroupedControls).map((row) => ({ ...row, group: null })),
  ];
}
