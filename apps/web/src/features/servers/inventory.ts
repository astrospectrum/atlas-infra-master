import { CreateServerSchema, type CreateServerInput, type ServerDto, type VirtualMachineDto } from '@atlas/shared';

/** Environments offered in forms and filters; any other text typed by the user is kept as is. */
export const ENVIRONMENT_PRESETS = ['Production', 'Staging', 'Development', 'Testing', 'Home Lab'];

export const VM_STATUSES = ['running', 'stopped', 'paused', 'provisioning'] as const;
export const CLUSTER_STATUSES = ['active', 'degraded', 'provisioning', 'offline'] as const;
export const NODE_ROLES = ['control-plane', 'worker', 'all-in-one'] as const;
export const STORAGE_TYPES = ['NVMe', 'SSD', 'HDD', 'RAID', 'Other'] as const;

export type EnvTone = 'prod' | 'stage' | 'dev' | 'other';

export function envTone(env: string): EnvTone {
  const e = env.toLowerCase();
  if (e.startsWith('prod')) return 'prod';
  if (e.startsWith('stag') || e.startsWith('pre')) return 'stage';
  if (e.startsWith('dev') || e.startsWith('test') || e.includes('lab')) return 'dev';
  return 'other';
}

export interface Usage {
  /** What the VMs claim. */
  used: number;
  /** What the machine has, or null when the spec was never filled in. */
  total: number | null;
}

export interface Capacity {
  cpu: Usage;
  ram: Usage;
  disk: Usage;
}

/** A stopped VM gives its CPU and memory back but keeps its disk. */
function holdsCompute(vm: VirtualMachineDto): boolean {
  return vm.status !== 'stopped';
}

export function serverCapacity(s: ServerDto): Capacity {
  let cpu = 0;
  let ram = 0;
  let disk = 0;
  for (const vm of s.vms) {
    if (holdsCompute(vm)) {
      cpu += vm.vcpu;
      ram += vm.ramGb;
    }
    disk += vm.storageGb;
  }
  return {
    cpu: { used: cpu, total: s.cpuCores },
    ram: { used: ram, total: s.ramGb },
    disk: { used: disk, total: s.storageGb },
  };
}

/** Share of the machine in use, 0..∞ (above 1 is overcommitted), or null when the total is unknown. */
export function ratio(u: Usage): number | null {
  if (!u.total || u.total <= 0) return null;
  return u.used / u.total;
}

export type LoadTone = 'ok' | 'warn' | 'bad' | 'none';

/**
 * How worrying a share is. Handing out more vCPUs than cores is normal on a hypervisor, so CPU
 * only warns; memory and disk beyond the machine really run out, so they turn red.
 */
export function usageTone(r: number | null, kind: 'cpu' | 'ram' | 'disk'): LoadTone {
  if (r === null) return 'none';
  if (r > 1) return kind === 'cpu' ? 'warn' : 'bad';
  if (r >= 0.85) return 'warn';
  return 'ok';
}

const TONE_RANK: Record<LoadTone, number> = { none: 0, ok: 1, warn: 2, bad: 3 };

/** The worst tone across CPU, memory and disk, for the list. */
export function serverTone(s: ServerDto): LoadTone {
  const c = serverCapacity(s);
  const tones = [usageTone(ratio(c.cpu), 'cpu'), usageTone(ratio(c.ram), 'ram'), usageTone(ratio(c.disk), 'disk')];
  return tones.reduce((worst, t) => (TONE_RANK[t] > TONE_RANK[worst] ? t : worst), 'none' as LoadTone);
}

/** The busiest of CPU and memory, used to sort and to colour the list. */
export function peakLoad(s: ServerDto): number | null {
  const c = serverCapacity(s);
  const values = [ratio(c.cpu), ratio(c.ram)].filter((v): v is number => v !== null);
  return values.length ? Math.max(...values) : null;
}

export interface FleetTotals {
  servers: number;
  environments: number;
  vms: number;
  vmsRunning: number;
  clusters: number;
  clustersHealthy: number;
  cores: number;
  ramGb: number;
  storageGb: number;
  gpus: number;
  vcpuAllocated: number;
  ramAllocated: number;
}

export function fleetTotals(servers: ServerDto[]): FleetTotals {
  const t: FleetTotals = {
    servers: servers.length,
    environments: new Set(servers.map((s) => s.environment)).size,
    vms: 0,
    vmsRunning: 0,
    clusters: 0,
    clustersHealthy: 0,
    cores: 0,
    ramGb: 0,
    storageGb: 0,
    gpus: 0,
    vcpuAllocated: 0,
    ramAllocated: 0,
  };
  for (const s of servers) {
    const c = serverCapacity(s);
    t.vms += s.vms.length;
    t.vmsRunning += s.vms.filter((v) => v.status === 'running').length;
    t.clusters += s.k8sClusters.length;
    t.clustersHealthy += s.k8sClusters.filter((k) => k.status === 'active').length;
    t.cores += s.cpuCores ?? 0;
    t.ramGb += s.ramGb ?? 0;
    t.storageGb += s.storageGb ?? 0;
    t.gpus += s.gpus.reduce((a, g) => a + (g.count ?? 1), 0);
    t.vcpuAllocated += c.cpu.used;
    t.ramAllocated += c.ram.used;
  }
  return t;
}

export type SortKey = 'recent' | 'name' | 'load';

/** Matches every word of the query against the server, its VMs and its clusters. */
export function matchesQuery(s: ServerDto, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = [
    s.name,
    s.hostname,
    s.environment,
    s.os,
    s.cpuModel,
    s.location,
    s.provider,
    ...s.tags,
    ...s.gpus.map((g) => g.model),
    ...s.metadata.map((m) => `${m.key} ${m.value}`),
    ...s.vms.flatMap((v) => [v.name, v.ipAddress, v.os]),
    ...s.k8sClusters.map((k) => k.name),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return words.every((w) => haystack.includes(w));
}

export function filterAndSort(
  servers: ServerDto[],
  opts: { query: string; environment: string | null; sort: SortKey },
): ServerDto[] {
  const list = servers.filter(
    (s) => (opts.environment === null || s.environment === opts.environment) && matchesQuery(s, opts.query),
  );
  if (opts.sort === 'name') {
    list.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  } else if (opts.sort === 'load') {
    list.sort((a, b) => (peakLoad(b) ?? -1) - (peakLoad(a) ?? -1));
  } else {
    list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }
  return list;
}

export function environmentsOf(servers: ServerDto[]): string[] {
  return [...new Set(servers.map((s) => s.environment))].sort((a, b) => {
    const ia = ENVIRONMENT_PRESETS.indexOf(a);
    const ib = ENVIRONMENT_PRESETS.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
  });
}

/** The server as a create payload: no ids or timestamps, VMs and clusters included. */
export function toCreateInput(s: ServerDto): CreateServerInput {
  return {
    name: s.name,
    hostname: s.hostname,
    environment: s.environment,
    tags: [...s.tags],
    os: s.os,
    cpuModel: s.cpuModel,
    cpuCores: s.cpuCores,
    ramGb: s.ramGb,
    ramType: s.ramType,
    storageGb: s.storageGb,
    storageType: s.storageType as CreateServerInput['storageType'],
    gpus: s.gpus.map((g) => ({ ...g })),
    networkSpeed: s.networkSpeed,
    location: s.location,
    provider: s.provider,
    metadata: s.metadata.map((m) => ({ ...m })),
    vms: s.vms.map((v) => ({
      name: v.name,
      vcpu: v.vcpu,
      ramGb: v.ramGb,
      storageGb: v.storageGb,
      os: v.os,
      status: v.status,
      ipAddress: v.ipAddress ?? null,
      notes: v.notes ?? null,
    })),
    // Host VM links point at ids that only exist on this server, so a copy starts unlinked.
    k8sClusters: s.k8sClusters.map((k) => ({
      name: k.name,
      version: k.version,
      nodeRole: k.nodeRole,
      status: k.status,
      vmId: null,
      podCidr: k.podCidr ?? null,
      metadata: (k.metadata ?? []).map((m) => ({ ...m })),
    })),
  };
}

/** A copy of the server for "Duplicate": same hardware and guests, new name, no hostname. */
export function duplicateInput(s: ServerDto, existingNames: string[]): CreateServerInput {
  const taken = new Set(existingNames);
  let name = `${s.name}-copy`;
  for (let i = 2; taken.has(name); i++) name = `${s.name}-copy-${i}`;
  return { ...toCreateInput(s), name, hostname: null };
}

export const INVENTORY_VERSION = 1;

export function toInventoryJson(servers: ServerDto[]): string {
  return JSON.stringify(
    { kind: 'atlas-servers', version: INVENTORY_VERSION, exportedAt: new Date().toISOString(), servers: servers.map(toCreateInput) },
    null,
    2,
  );
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  // Quote anything with separators, quotes or newlines; neutralise spreadsheet formulas.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export const CSV_COLUMNS = [
  'name',
  'hostname',
  'environment',
  'os',
  'cpu_model',
  'cpu_cores',
  'ram_gb',
  'storage_gb',
  'storage_type',
  'gpus',
  'location',
  'provider',
  'vms',
  'vcpu_allocated',
  'ram_allocated_gb',
  'k8s_clusters',
  'tags',
] as const;

export function toCsv(servers: ServerDto[]): string {
  const rows = servers.map((s) => {
    const c = serverCapacity(s);
    return [
      s.name,
      s.hostname,
      s.environment,
      s.os,
      s.cpuModel,
      s.cpuCores,
      s.ramGb,
      s.storageGb,
      s.storageType,
      s.gpus.map((g) => `${g.count}x ${g.model}`).join('; '),
      s.location,
      s.provider,
      s.vms.length,
      c.cpu.used,
      c.ram.used,
      s.k8sClusters.length,
      s.tags.join('; '),
    ]
      .map(csvCell)
      .join(',');
  });
  return [CSV_COLUMNS.join(','), ...rows].join('\n');
}

export interface ParsedInventory {
  servers: CreateServerInput[];
  errors: string[];
}

/** Reads an inventory file: the export format, a bare array of servers, or a single server. */
export function parseInventory(text: string): ParsedInventory {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { servers: [], errors: ['The file is not valid JSON.'] };
  }
  const list: unknown[] = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as { servers?: unknown }).servers)
      ? (data as { servers: unknown[] }).servers
      : data && typeof data === 'object'
        ? [data]
        : [];
  if (list.length === 0) return { servers: [], errors: ['No servers found in the file.'] };

  const servers: CreateServerInput[] = [];
  const errors: string[] = [];
  list.forEach((item, i) => {
    const parsed = CreateServerSchema.safeParse(item);
    if (parsed.success) {
      servers.push(parsed.data);
    } else {
      const label =
        item && typeof item === 'object' && typeof (item as { name?: unknown }).name === 'string'
          ? `"${(item as { name: string }).name}"`
          : `#${i + 1}`;
      const issue = parsed.error.issues[0];
      errors.push(`Server ${label}: ${issue?.path.join('.') || 'value'} ${issue?.message ?? 'is invalid'}`);
    }
  });
  return { servers, errors };
}

/** Sizes as vendors print them: 4000 GB is "4 TB". */
export function formatGb(gb: number | null | undefined): string {
  if (gb === null || gb === undefined) return '—';
  if (gb >= 1000) {
    const tb = gb / 1000;
    return `${Number.isInteger(tb) ? tb : tb.toFixed(1)} TB`;
  }
  return `${Number.isInteger(gb) ? gb : gb.toFixed(1)} GB`;
}
