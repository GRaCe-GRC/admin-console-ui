export interface CreateMappingRequest {
  requirementId: string;
  controlId: string;
  rationale: string | null;
}

export interface UpdateMappingRequest {
  rationale: string | null;
}
