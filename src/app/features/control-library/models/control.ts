export interface CreateControlRequest {
  groupId: string | null;
  parentControlId: string | null;
  controlRef: string;
  title: string;
  statement: string | null;
}

export type UpdateControlRequest = CreateControlRequest;
