import { z } from 'zod';

export const GpuSpecSchema = z.object({
  model: z.string().min(1, 'GPU model is required'),
  vramGb: z.number().nonnegative().optional(),
  count: z.number().int().min(1).default(1),
});

export type GpuSpec = z.infer<typeof GpuSpecSchema>;

export const MetadataEntrySchema = z.object({
  key: z.string().min(1),
  value: z.string(),
});

export type MetadataEntry = z.infer<typeof MetadataEntrySchema>;

export const CreateVmSchema = z.object({
  name: z.string().min(1, 'VM name is required'),
  vcpu: z.number().int().min(1).default(2),
  ramGb: z.number().positive().default(4),
  storageGb: z.number().positive().default(40),
  os: z.string().optional().default('Ubuntu 24.04'),
  status: z.enum(['running', 'stopped', 'paused', 'provisioning']).default('running'),
  ipAddress: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const UpdateVmSchema = CreateVmSchema.partial();

export type CreateVmInput = z.infer<typeof CreateVmSchema>;
export type UpdateVmInput = z.infer<typeof UpdateVmSchema>;

export interface VirtualMachineDto extends CreateVmInput {
  id: string;
  serverId: string;
  createdAt: string;
  updatedAt: string;
}

export const CreateK8sClusterSchema = z.object({
  name: z.string().min(1, 'Cluster name is required'),
  version: z.string().optional().default('1.31'),
  nodeRole: z.enum(['control-plane', 'worker', 'all-in-one']).default('worker'),
  vmId: z.string().uuid().optional().nullable(),
  status: z.enum(['active', 'degraded', 'provisioning', 'offline']).default('active'),
  podCidr: z.string().optional().nullable(),
  metadata: z.array(MetadataEntrySchema).optional().default([]),
});

export const UpdateK8sClusterSchema = CreateK8sClusterSchema.partial();

export type CreateK8sClusterInput = z.infer<typeof CreateK8sClusterSchema>;
export type UpdateK8sClusterInput = z.infer<typeof UpdateK8sClusterSchema>;

export interface K8sClusterDto extends CreateK8sClusterInput {
  id: string;
  serverId: string;
  createdAt: string;
  updatedAt: string;
}

export const CreateServerSchema = z.object({
  name: z.string().min(1, 'Server name is required'),
  hostname: z.string().optional().nullable(),
  environment: z.string().optional().default('Production'),
  tags: z.array(z.string()).optional().default([]),
  os: z.string().optional().nullable(),
  cpuModel: z.string().optional().nullable(),
  cpuCores: z.number().int().positive().optional().nullable(),
  ramGb: z.number().positive().optional().nullable(),
  ramType: z.string().optional().nullable(),
  storageGb: z.number().positive().optional().nullable(),
  storageType: z.enum(['NVMe', 'SSD', 'HDD', 'RAID', 'Other']).optional().nullable(),
  gpus: z.array(GpuSpecSchema).optional().default([]),
  networkSpeed: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  provider: z.string().optional().nullable(),
  metadata: z.array(MetadataEntrySchema).optional().default([]),
  vms: z.array(CreateVmSchema).optional().default([]),
  k8sClusters: z.array(CreateK8sClusterSchema).optional().default([]),
});

export const UpdateServerSchema = CreateServerSchema.omit({ vms: true, k8sClusters: true }).partial();

export type CreateServerInput = z.infer<typeof CreateServerSchema>;
export type UpdateServerInput = z.infer<typeof UpdateServerSchema>;

export interface ServerDto {
  id: string;
  userId: string;
  name: string;
  hostname: string | null;
  environment: string;
  tags: string[];
  os: string | null;
  cpuModel: string | null;
  cpuCores: number | null;
  ramGb: number | null;
  ramType: string | null;
  storageGb: number | null;
  storageType: string | null;
  gpus: GpuSpec[];
  networkSpeed: string | null;
  location: string | null;
  provider: string | null;
  metadata: MetadataEntry[];
  vms: VirtualMachineDto[];
  k8sClusters: K8sClusterDto[];
  createdAt: string;
  updatedAt: string;
}
