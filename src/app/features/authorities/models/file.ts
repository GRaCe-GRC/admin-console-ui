import { DashboardFile, DashboardRequirement } from '../../../core/dashboard/dashboard';

export interface CreateFileRequest {
  frameworkId: string;
  title: string;
  versionLabel: string | null;
  publicationDate: string | null;
  sourceUrl: string | null;
}

export function requirementCount(file: DashboardFile): number {
  const count = (requirements: DashboardRequirement[]): number =>
    requirements.reduce((total, requirement) => total + 1 + count(requirement.children), 0);
  return count(file.requirements);
}
