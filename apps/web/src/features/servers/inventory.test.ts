import { describe, expect, it } from 'vitest';
import type { ServerDto, VirtualMachineDto } from '@atlas/shared';
import {
  duplicateInput,
  envTone,
  filterAndSort,
  fleetTotals,
  parseInventory,
  serverCapacity,
  toCsv,
  toInventoryJson,
} from './inventory';

const NOW = '2026-12-01T10:00:00.000Z';

function vm(id: string, extra: Partial<VirtualMachineDto> = {}): VirtualMachineDto {
  return {
    id,
    serverId: 's1',
    name: id,
    vcpu: 4,
    ramGb: 8,
    storageGb: 100,
    os: 'Ubuntu 24.04',
    status: 'running',
    ipAddress: null,
    notes: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...extra,
  };
}

function server(id: string, extra: Partial<ServerDto> = {}): ServerDto {
  return {
    id,
    userId: 'u1',
    name: id,
    hostname: null,
    environment: 'Production',
    tags: [],
    os: null,
    cpuModel: null,
    cpuCores: 16,
    ramGb: 64,
    ramType: null,
    storageGb: 1000,
    storageType: 'NVMe',
    gpus: [],
    networkSpeed: null,
    location: null,
    provider: null,
    metadata: [],
    vms: [],
    k8sClusters: [],
    createdAt: NOW,
    updatedAt: NOW,
    ...extra,
  };
}

describe('serverCapacity', () => {
  it('counts CPU and memory of non-stopped VMs and disk of every VM', () => {
    const s = server('a', { vms: [vm('v1'), vm('v2', { status: 'stopped' }), vm('v3', { status: 'paused' })] });
    const c = serverCapacity(s);
    expect(c.cpu).toEqual({ used: 8, total: 16 });
    expect(c.ram).toEqual({ used: 16, total: 64 });
    expect(c.disk).toEqual({ used: 300, total: 1000 });
  });

  it('keeps an unknown total as null', () => {
    expect(serverCapacity(server('a', { cpuCores: null })).cpu.total).toBeNull();
  });
});

describe('fleetTotals', () => {
  it('adds up the fleet', () => {
    const t = fleetTotals([
      server('a', { vms: [vm('v1'), vm('v2', { status: 'stopped' })], gpus: [{ model: 'L40S', count: 2 }] }),
      server('b', { environment: 'Staging', cpuCores: null }),
    ]);
    expect(t).toMatchObject({ servers: 2, environments: 2, vms: 2, vmsRunning: 1, cores: 16, ramGb: 128, gpus: 2, vcpuAllocated: 4 });
  });
});

describe('filterAndSort', () => {
  const list = [
    server('web-2', { createdAt: '2026-01-02T00:00:00Z', vms: [vm('db', { ipAddress: '10.0.0.9' })] }),
    server('web-10', { createdAt: '2026-01-03T00:00:00Z', environment: 'Staging' }),
    server('edge', { createdAt: '2026-01-01T00:00:00Z', tags: ['gpu'], vms: [vm('x', { vcpu: 16 })] }),
  ];

  it('matches every word against the server and its guests', () => {
    expect(filterAndSort(list, { query: '10.0.0.9', environment: null, sort: 'recent' }).map((s) => s.id)).toEqual(['web-2']);
    expect(filterAndSort(list, { query: 'GPU edge', environment: null, sort: 'recent' }).map((s) => s.id)).toEqual(['edge']);
    expect(filterAndSort(list, { query: 'edge web', environment: null, sort: 'recent' })).toEqual([]);
  });

  it('filters by environment and sorts', () => {
    expect(filterAndSort(list, { query: '', environment: 'Staging', sort: 'recent' }).map((s) => s.id)).toEqual(['web-10']);
    expect(filterAndSort(list, { query: '', environment: null, sort: 'recent' }).map((s) => s.id)).toEqual(['web-10', 'web-2', 'edge']);
    expect(filterAndSort(list, { query: '', environment: null, sort: 'name' }).map((s) => s.id)).toEqual(['edge', 'web-2', 'web-10']);
    expect(filterAndSort(list, { query: '', environment: null, sort: 'load' })[0].id).toBe('edge');
  });
});

describe('export and import', () => {
  const original = server('node-1', {
    hostname: '10.0.0.1',
    vms: [vm('app', { id: 'vm-uuid' })],
    k8sClusters: [
      {
        id: 'k1',
        serverId: 'node-1',
        vmId: 'vm-uuid',
        name: 'prod',
        version: '1.31',
        nodeRole: 'worker',
        status: 'active',
        podCidr: null,
        metadata: [],
        createdAt: NOW,
        updatedAt: NOW,
      },
    ],
  });

  it('round-trips the JSON export through the importer', () => {
    const parsed = parseInventory(toInventoryJson([original]));
    expect(parsed.errors).toEqual([]);
    expect(parsed.servers).toHaveLength(1);
    expect(parsed.servers[0]).toMatchObject({ name: 'node-1', hostname: '10.0.0.1', vms: [{ name: 'app' }] });
    // Ids of the old account never leak into the new one.
    expect(JSON.stringify(parsed.servers)).not.toContain('vm-uuid');
  });

  it('accepts a bare array and reports invalid entries by name', () => {
    const parsed = parseInventory(JSON.stringify([{ name: 'ok' }, { name: 'bad', cpuCores: -2 }, { hostname: 'x' }]));
    expect(parsed.servers.map((s) => s.name)).toEqual(['ok']);
    expect(parsed.errors).toHaveLength(2);
    expect(parsed.errors[0]).toContain('"bad"');
    expect(parsed.errors[1]).toContain('#3');
  });

  it('rejects files that are not JSON', () => {
    expect(parseInventory('name: x').errors[0]).toMatch(/not valid JSON/);
  });

  it('quotes CSV cells and neutralises formulas', () => {
    const csv = toCsv([server('a, "b"', { tags: ['=cmd()'] })]);
    const [head, row] = csv.split('\n');
    expect(head.startsWith('name,hostname,environment')).toBe(true);
    expect(row.startsWith('"a, ""b""",')).toBe(true);
    expect(row.endsWith(",'=cmd()")).toBe(true);
  });

  it('names a duplicate so it does not clash', () => {
    const dup = duplicateInput(original, ['node-1', 'node-1-copy']);
    expect(dup.name).toBe('node-1-copy-2');
    expect(dup.hostname).toBeNull();
    expect(dup.k8sClusters?.[0].vmId).toBeNull();
  });
});

describe('envTone', () => {
  it('groups environment names', () => {
    expect(envTone('Production')).toBe('prod');
    expect(envTone('staging')).toBe('stage');
    expect(envTone('Home Lab')).toBe('dev');
    expect(envTone('DR site')).toBe('other');
  });
});

describe('usage tones', () => {
  it('only warns for vCPU overcommit but flags memory overcommit', async () => {
    const { serverTone, usageTone } = await import('./inventory');
    expect(usageTone(1.2, 'cpu')).toBe('warn');
    expect(usageTone(1.2, 'ram')).toBe('bad');
    expect(usageTone(0.5, 'disk')).toBe('ok');
    expect(usageTone(null, 'ram')).toBe('none');
    expect(serverTone(server('a', { vms: [vm('v', { vcpu: 20, ramGb: 8 })] }))).toBe('warn');
    expect(serverTone(server('a', { vms: [vm('v', { vcpu: 2, ramGb: 80 })] }))).toBe('bad');
  });
});
