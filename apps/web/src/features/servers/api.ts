import type {
  CreateK8sClusterInput,
  CreateServerInput,
  CreateVmInput,
  K8sClusterDto,
  ServerDto,
  UpdateServerInput,
  UpdateVmInput,
  VirtualMachineDto,
} from '@atlas/shared';

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export const serversApi = {
  list: () => apiFetch<ServerDto[]>('/api/servers'),
  create: (input: CreateServerInput) =>
    apiFetch<ServerDto>('/api/servers', { method: 'POST', body: JSON.stringify(input) }),
  update: (id: string, input: UpdateServerInput) =>
    apiFetch<ServerDto>(`/api/servers/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  remove: (id: string) =>
    apiFetch<{ deleted: true }>(`/api/servers/${id}`, { method: 'DELETE' }),
  addVm: (serverId: string, input: CreateVmInput) =>
    apiFetch<VirtualMachineDto>(`/api/servers/${serverId}/vms`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateVm: (serverId: string, vmId: string, input: UpdateVmInput) =>
    apiFetch<VirtualMachineDto>(`/api/servers/${serverId}/vms/${vmId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  deleteVm: (serverId: string, vmId: string) =>
    apiFetch<{ deleted: true }>(`/api/servers/${serverId}/vms/${vmId}`, {
      method: 'DELETE',
    }),
  addK8sCluster: (serverId: string, input: CreateK8sClusterInput) =>
    apiFetch<K8sClusterDto>(`/api/servers/${serverId}/k8s-clusters`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  deleteK8sCluster: (serverId: string, clusterId: string) =>
    apiFetch<{ deleted: true }>(`/api/servers/${serverId}/k8s-clusters/${clusterId}`, {
      method: 'DELETE',
    }),
};
