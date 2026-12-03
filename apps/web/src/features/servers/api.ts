import type {
  CreateK8sClusterInput,
  CreateServerInput,
  CreateVmInput,
  K8sClusterDto,
  ServerDto,
  UpdateK8sClusterInput,
  UpdateServerInput,
  UpdateVmInput,
  VirtualMachineDto,
} from '@atlas/shared';

/** Pulls a readable message out of a Nest error body (`{ message }`, or a list of validation issues). */
function errorMessage(text: string, status: number): string {
  try {
    const body = JSON.parse(text) as { message?: unknown };
    if (typeof body.message === 'string') return body.message;
    if (Array.isArray(body.message)) return body.message.map(String).join('; ');
  } catch {
    // Not JSON: fall through to the raw text.
  }
  return text || `Request failed (${status})`;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(errorMessage(text, res.status));
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export const serversApi = {
  list: () => apiFetch<ServerDto[]>('/api/servers'),
  create: (input: CreateServerInput) => apiFetch<ServerDto>('/api/servers', json('POST', input)),
  update: (id: string, input: UpdateServerInput) => apiFetch<ServerDto>(`/api/servers/${id}`, json('PATCH', input)),
  remove: (id: string) => apiFetch<{ deleted: true }>(`/api/servers/${id}`, { method: 'DELETE' }),

  addVm: (serverId: string, input: CreateVmInput) =>
    apiFetch<VirtualMachineDto>(`/api/servers/${serverId}/vms`, json('POST', input)),
  updateVm: (serverId: string, vmId: string, input: UpdateVmInput) =>
    apiFetch<VirtualMachineDto>(`/api/servers/${serverId}/vms/${vmId}`, json('PATCH', input)),
  deleteVm: (serverId: string, vmId: string) =>
    apiFetch<{ deleted: true }>(`/api/servers/${serverId}/vms/${vmId}`, { method: 'DELETE' }),

  addK8sCluster: (serverId: string, input: CreateK8sClusterInput) =>
    apiFetch<K8sClusterDto>(`/api/servers/${serverId}/k8s-clusters`, json('POST', input)),
  updateK8sCluster: (serverId: string, clusterId: string, input: UpdateK8sClusterInput) =>
    apiFetch<K8sClusterDto>(`/api/servers/${serverId}/k8s-clusters/${clusterId}`, json('PATCH', input)),
  deleteK8sCluster: (serverId: string, clusterId: string) =>
    apiFetch<{ deleted: true }>(`/api/servers/${serverId}/k8s-clusters/${clusterId}`, { method: 'DELETE' }),
};
