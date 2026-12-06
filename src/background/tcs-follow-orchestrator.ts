import type { TcsFollowRegistration } from '../domain/tcs-follow-registration';

export interface FollowTcsApi {
  register(document: TcsFollowRegistration): Promise<{
    rootWorkflowId: string;
    created: boolean;
    followEnabled: boolean;
    status: string;
    lastError: {phase: string; detail: string} | null;
  }>;
}

export function registerFollow(document: TcsFollowRegistration, client: FollowTcsApi) {
  return client.register(document);
}
