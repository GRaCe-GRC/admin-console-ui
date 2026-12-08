import { DashboardAuthority, DashboardFile, DashboardFramework, DashboardRequirement } from '../../../core/dashboard/dashboard';

export interface RequirementOption {
  requirement: DashboardRequirement;
  file: DashboardFile;
  framework: DashboardFramework;
  authority: DashboardAuthority;
}

export function requirementOptions(authorities: DashboardAuthority[]): RequirementOption[] {
  const all: RequirementOption[] = authorities.flatMap((authority) =>
    authority.frameworks.flatMap((framework) =>
      framework.files.flatMap((file) => file.requirements.map((requirement) => ({ requirement, file, framework, authority }))),
    ),
  );
  for (let i = 0; i < all.length; i++) {
    const option = all[i];
    all.splice(i + 1, 0, ...option.requirement.children.map((child) => ({ ...option, requirement: child })));
  }
  return all.filter((option) => option.requirement.children.length === 0);
}
