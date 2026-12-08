export interface CreateAuthorityRequest {
  name: string;
  jurisdiction: string;
}

export interface UpdateAuthorityRequest {
  name: string;
  jurisdiction: string;
  enabled: boolean;
}
