import type { Architecture } from '../dsl/types';
import { k8sProdCluster } from './k8s-prod-cluster';

export const architectures: Architecture[] = [k8sProdCluster];

export function getArchitecture(id: string): Architecture | undefined {
  return architectures.find((a) => a.id === id);
}
