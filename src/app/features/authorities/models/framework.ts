export interface CreateFrameworkRequest {
  authorityId: string;
  name: string;
  shortName: string | null;
  citation: string | null;
}

export interface UpdateFrameworkRequest {
  name: string;
  shortName: string | null;
  citation: string | null;
  enabled: boolean;
}
