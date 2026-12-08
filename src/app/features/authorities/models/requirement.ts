import { DashboardRequirement } from '../../../core/dashboard/dashboard';

export interface CreateRequirementRequest {
  fileId: string;
  parentRequirementId: string | null;
  provisionRef: string;
  heading: string | null;
  text: string | null;
}

export interface UpdateRequirementRequest {
  provisionRef: string;
  heading: string | null;
  text: string | null;
}

export interface RequirementOption {
  requirement: DashboardRequirement;
  level: number;
}

export function requirementOptions(requirements: DashboardRequirement[], level = 0): RequirementOption[] {
  return requirements.flatMap((requirement) => [{ requirement, level }, ...requirementOptions(requirement.children, level + 1)]);
}
