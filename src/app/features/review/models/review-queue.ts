import {
  Dashboard,
  DashboardAuthority,
  DashboardControl,
  DashboardControlGroup,
  DashboardFile,
  DashboardFramework,
  DashboardMappedControl,
  DashboardRequirement,
  ReviewStatus,
} from '../../../core/dashboard/dashboard';

export interface PendingFile {
  file: DashboardFile;
  requirements: DashboardRequirement[];
}

export interface PendingFramework {
  authority: DashboardAuthority;
  framework: DashboardFramework;
  files: PendingFile[];
}

export interface PendingGroup {
  group: DashboardControlGroup | null;
  controls: DashboardControl[];
}

export interface PendingMapping {
  mapping: DashboardMappedControl;
  requirement: DashboardRequirement;
  file: DashboardFile;
  framework: DashboardFramework;
  controlStatus: ReviewStatus;
}

export interface ReviewQueue {
  requirements: PendingFramework[];
  requirementCount: number;
  controls: PendingGroup[];
  controlCount: number;
  mappings: PendingMapping[];
}

function inTreeOrder<T>(roots: T[], childrenOf: (node: T) => T[]): T[] {
  const rows = [...roots];
  for (let i = 0; i < rows.length; i++) {
    rows.splice(i + 1, 0, ...childrenOf(rows[i]));
  }
  return rows;
}

export function reviewQueue(dashboard: Dashboard | null): ReviewQueue {
  const queue: ReviewQueue = { requirements: [], requirementCount: 0, controls: [], controlCount: 0, mappings: [] };
  if (!dashboard) {
    return queue;
  }
  const controlGroups: PendingGroup[] = [
    ...inTreeOrder(dashboard.controlGroups, (group) => group.children).map((group) => ({ group, controls: inTreeOrder(group.controls, (control) => control.enhancements) })),
    { group: null, controls: inTreeOrder(dashboard.ungroupedControls, (control) => control.enhancements) },
  ];
  const controlStatus = new Map<string, ReviewStatus>();
  for (const { controls } of controlGroups) {
    for (const control of controls) {
      controlStatus.set(control.id, control.status);
    }
  }
  for (const { group, controls } of controlGroups) {
    const pending = controls.filter((control) => control.status === 'PENDING');
    if (pending.length > 0) {
      queue.controls.push({ group, controls: pending });
      queue.controlCount += pending.length;
    }
  }
  for (const authority of dashboard.authorities) {
    for (const framework of authority.frameworks) {
      const files: PendingFile[] = [];
      for (const file of framework.files) {
        const requirements = inTreeOrder(file.requirements, (requirement) => requirement.children);
        const pending = requirements.filter((requirement) => requirement.status === 'PENDING');
        if (pending.length > 0) {
          files.push({ file, requirements: pending });
          queue.requirementCount += pending.length;
        }
        for (const requirement of requirements) {
          for (const mapping of requirement.mappedControls) {
            if (mapping.status === 'PENDING') {
              queue.mappings.push({ mapping, requirement, file, framework, controlStatus: controlStatus.get(mapping.controlId) ?? 'UNKNOWN' });
            }
          }
        }
      }
      if (files.length > 0) {
        queue.requirements.push({ authority, framework, files });
      }
    }
  }
  return queue;
}

export function blocksApproval(pending: PendingMapping): boolean {
  return pending.requirement.status !== 'APPROVED' || pending.controlStatus !== 'APPROVED';
}

export function requirementLabel(requirement: DashboardRequirement): string {
  return [requirement.provisionRef, requirement.heading].filter(Boolean).join(' ');
}

export function controlLabel(control: DashboardControl): string {
  return `${control.controlRef} ${control.title}`;
}

export function mappingLabel(pending: PendingMapping): string {
  return `${pending.requirement.provisionRef} ↔ ${pending.mapping.controlRef} ${pending.mapping.title}`;
}
