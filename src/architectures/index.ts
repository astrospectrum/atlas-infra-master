import type { Architecture } from '../dsl/types';
import { validateArchitecture } from '../dsl/validate';
import { simpleWebApp } from './simple-web-app';
import { k8sProdCluster } from './k8s-prod-cluster';
import { threeTierNetwork } from './three-tier-network';

/** Ordered from smallest to largest so the gallery reads as an evolution. */
export const architectures: Architecture[] = [simpleWebApp, k8sProdCluster, threeTierNetwork];

// Fail loudly in development when an architecture references unknown ids.
if (import.meta.env.DEV) {
  for (const arch of architectures) {
    const errors = validateArchitecture(arch);
    if (errors.length) throw new Error(`Invalid architecture ${arch.id}:\n${errors.join('\n')}`);
  }
}

export function getArchitecture(id: string): Architecture | undefined {
  return architectures.find((a) => a.id === id);
}
