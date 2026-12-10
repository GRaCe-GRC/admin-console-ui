export interface Dashboard {
  authorities: DashboardAuthority[];
  controlGroups: DashboardControlGroup[];
  ungroupedControls: DashboardControl[];
}

export interface DashboardAuthority {
  id: string;
  name: string;
  jurisdiction: string;
  enabled: boolean;
  createdAt: string;
  createdBy: string;
  frameworks: DashboardFramework[];
}

export interface DashboardFramework {
  id: string;
  name: string;
  shortName: string | null;
  citation: string | null;
  enabled: boolean;
  createdAt: string;
  createdBy: string;
  coverage: DashboardCoverage;
  files: DashboardFile[];
}

export interface DashboardFile {
  id: string;
  title: string;
  sourceUrl: string | null;
  versionLabel: string | null;
  publicationDate: string | null;
  ingestionStatus: IngestionStatus;
  contentType: string | null;
  sizeBytes: number | null;
  originalFileName: string | null;
  storedAt: string | null;
  createdAt: string;
  createdBy: string;
  coverage: DashboardCoverage;
  requirements: DashboardRequirement[];
}

export type IngestionStatus = 'AWAITING_CONTENT' | 'STORED' | 'INGESTED' | 'UNKNOWN';

export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'UNKNOWN';

export interface DashboardReview {
  status: ReviewStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewComment: string | null;
}

export interface DashboardRequirement extends DashboardReview {
  id: string;
  provisionRef: string;
  heading: string | null;
  text: string | null;
  createdAt: string;
  createdBy: string;
  mappedControls: DashboardMappedControl[];
  children: DashboardRequirement[];
}

export interface DashboardCoverage {
  mapped: number;
  total: number;
}

export interface DashboardMappedControl extends DashboardReview {
  mappingId: string;
  controlId: string;
  controlRef: string;
  title: string;
  rationale: string | null;
}

export interface DashboardControlGroup {
  id: string;
  groupRef: string;
  title: string;
  createdAt: string;
  createdBy: string;
  controls: DashboardControl[];
  children: DashboardControlGroup[];
}

export interface DashboardControl extends DashboardReview {
  id: string;
  controlRef: string;
  title: string;
  statement: string | null;
  createdAt: string;
  createdBy: string;
  mappedRequirements: DashboardMappedRequirement[];
  enhancements: DashboardControl[];
}

export interface DashboardMappedRequirement extends DashboardReview {
  mappingId: string;
  requirementId: string;
  provisionRef: string;
  heading: string | null;
  fileId: string;
  fileTitle: string;
  frameworkId: string;
  frameworkName: string;
  authorityId: string;
  authorityName: string;
  rationale: string | null;
}
