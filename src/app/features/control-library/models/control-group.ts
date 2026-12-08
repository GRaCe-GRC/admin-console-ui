export interface CreateControlGroupRequest {
  parentGroupId: string | null;
  groupRef: string;
  title: string;
}

export type UpdateControlGroupRequest = CreateControlGroupRequest;
