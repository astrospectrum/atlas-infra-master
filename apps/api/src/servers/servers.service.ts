import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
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
import type {
  K8sClusterRow,
  ServerRow,
  VirtualMachineRow,
} from '../database/database.types';
import { DatabaseService } from '../database/database.service';

function toVmDto(row: VirtualMachineRow): VirtualMachineDto {
  return {
    id: row.id,
    serverId: row.server_id,
    name: row.name,
    vcpu: row.vcpu,
    ramGb: row.ram_gb,
    storageGb: row.storage_gb,
    os: row.os,
    status: row.status,
    ipAddress: row.ip_address,
    notes: row.notes,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function toK8sDto(row: K8sClusterRow): K8sClusterDto {
  return {
    id: row.id,
    serverId: row.server_id,
    vmId: row.vm_id,
    name: row.name,
    version: row.version,
    nodeRole: row.node_role,
    status: row.status,
    podCidr: row.pod_cidr,
    metadata: Array.isArray(row.metadata) ? row.metadata : [],
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function toServerDto(
  row: ServerRow,
  vms: VirtualMachineRow[] = [],
  clusters: K8sClusterRow[] = [],
): ServerDto {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    hostname: row.hostname,
    environment: row.environment,
    tags: Array.isArray(row.tags) ? row.tags : [],
    os: row.os,
    cpuModel: row.cpu_model,
    cpuCores: row.cpu_cores,
    ramGb: row.ram_gb,
    ramType: row.ram_type,
    storageGb: row.storage_gb,
    storageType: row.storage_type,
    gpus: Array.isArray(row.gpus) ? row.gpus : [],
    networkSpeed: row.network_speed,
    location: row.location,
    provider: row.provider,
    metadata: Array.isArray(row.metadata) ? row.metadata : [],
    vms: vms.map(toVmDto),
    k8sClusters: clusters.map(toK8sDto),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

@Injectable()
export class ServersService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  private async assertServerOwner(serverId: string, userId: string): Promise<ServerRow> {
    const server = await this.database.db
      .selectFrom('servers')
      .selectAll()
      .where('id', '=', serverId)
      .executeTakeFirst();

    if (!server) {
      throw new NotFoundException('Server not found');
    }
    if (server.user_id !== userId) {
      throw new ForbiddenException('You do not have access to this server');
    }
    return server;
  }

  async listForUser(userId: string): Promise<ServerDto[]> {
    const servers = await this.database.db
      .selectFrom('servers')
      .selectAll()
      .where('user_id', '=', userId)
      .orderBy('created_at', 'desc')
      .execute();

    if (servers.length === 0) return [];

    const serverIds = servers.map((s) => s.id);
    const [vms, clusters] = await Promise.all([
      this.database.db
        .selectFrom('virtual_machines')
        .selectAll()
        .where('server_id', 'in', serverIds)
        .orderBy('created_at', 'asc')
        .execute(),
      this.database.db
        .selectFrom('k8s_clusters')
        .selectAll()
        .where('server_id', 'in', serverIds)
        .orderBy('created_at', 'asc')
        .execute(),
    ]);

    return servers.map((s) =>
      toServerDto(
        s,
        vms.filter((v) => v.server_id === s.id),
        clusters.filter((c) => c.server_id === s.id),
      ),
    );
  }

  async getById(serverId: string, userId: string): Promise<ServerDto> {
    const server = await this.assertServerOwner(serverId, userId);
    const [vms, clusters] = await Promise.all([
      this.database.db
        .selectFrom('virtual_machines')
        .selectAll()
        .where('server_id', '=', serverId)
        .orderBy('created_at', 'asc')
        .execute(),
      this.database.db
        .selectFrom('k8s_clusters')
        .selectAll()
        .where('server_id', '=', serverId)
        .orderBy('created_at', 'asc')
        .execute(),
    ]);
    return toServerDto(server, vms, clusters);
  }

  async create(userId: string, input: CreateServerInput): Promise<ServerDto> {
    const server = await this.database.db
      .insertInto('servers')
      .values({
        user_id: userId,
        name: input.name,
        hostname: input.hostname ?? null,
        environment: input.environment ?? 'Production',
        tags: JSON.stringify(input.tags ?? []),
        os: input.os ?? null,
        cpu_model: input.cpuModel ?? null,
        cpu_cores: input.cpuCores ?? null,
        ram_gb: input.ramGb ?? null,
        ram_type: input.ramType ?? null,
        storage_gb: input.storageGb ?? null,
        storage_type: input.storageType ?? null,
        gpus: JSON.stringify(input.gpus ?? []),
        network_speed: input.networkSpeed ?? null,
        location: input.location ?? null,
        provider: input.provider ?? null,
        metadata: JSON.stringify(input.metadata ?? []),
        updated_at: new Date(),
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    const createdVms: VirtualMachineRow[] = [];
    for (const vm of input.vms ?? []) {
      const row = await this.database.db
        .insertInto('virtual_machines')
        .values({
          server_id: server.id,
          name: vm.name,
          vcpu: vm.vcpu ?? 2,
          ram_gb: vm.ramGb ?? 4,
          storage_gb: vm.storageGb ?? 40,
          os: vm.os ?? 'Ubuntu 24.04',
          status: vm.status ?? 'running',
          ip_address: vm.ipAddress ?? null,
          notes: vm.notes ?? null,
          updated_at: new Date(),
        })
        .returningAll()
        .executeTakeFirstOrThrow();
      createdVms.push(row);
    }

    const createdClusters: K8sClusterRow[] = [];
    for (const cluster of input.k8sClusters ?? []) {
      const row = await this.database.db
        .insertInto('k8s_clusters')
        .values({
          server_id: server.id,
          vm_id: cluster.vmId ?? null,
          name: cluster.name,
          version: cluster.version ?? '1.31',
          node_role: cluster.nodeRole ?? 'worker',
          status: cluster.status ?? 'active',
          pod_cidr: cluster.podCidr ?? null,
          metadata: JSON.stringify(cluster.metadata ?? []),
          updated_at: new Date(),
        })
        .returningAll()
        .executeTakeFirstOrThrow();
      createdClusters.push(row);
    }

    return toServerDto(server, createdVms, createdClusters);
  }

  async update(serverId: string, userId: string, input: UpdateServerInput): Promise<ServerDto> {
    await this.assertServerOwner(serverId, userId);

    await this.database.db
      .updateTable('servers')
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.hostname !== undefined ? { hostname: input.hostname } : {}),
        ...(input.environment !== undefined ? { environment: input.environment } : {}),
        ...(input.tags !== undefined ? { tags: JSON.stringify(input.tags) } : {}),
        ...(input.os !== undefined ? { os: input.os } : {}),
        ...(input.cpuModel !== undefined ? { cpu_model: input.cpuModel } : {}),
        ...(input.cpuCores !== undefined ? { cpu_cores: input.cpuCores } : {}),
        ...(input.ramGb !== undefined ? { ram_gb: input.ramGb } : {}),
        ...(input.ramType !== undefined ? { ram_type: input.ramType } : {}),
        ...(input.storageGb !== undefined ? { storage_gb: input.storageGb } : {}),
        ...(input.storageType !== undefined ? { storage_type: input.storageType } : {}),
        ...(input.gpus !== undefined ? { gpus: JSON.stringify(input.gpus) } : {}),
        ...(input.networkSpeed !== undefined ? { network_speed: input.networkSpeed } : {}),
        ...(input.location !== undefined ? { location: input.location } : {}),
        ...(input.provider !== undefined ? { provider: input.provider } : {}),
        ...(input.metadata !== undefined ? { metadata: JSON.stringify(input.metadata) } : {}),
        updated_at: new Date(),
      })
      .where('id', '=', serverId)
      .execute();

    return this.getById(serverId, userId);
  }

  async delete(serverId: string, userId: string): Promise<{ deleted: true }> {
    await this.assertServerOwner(serverId, userId);
    await this.database.db.deleteFrom('servers').where('id', '=', serverId).execute();
    return { deleted: true };
  }

  async addVm(serverId: string, userId: string, input: CreateVmInput): Promise<VirtualMachineDto> {
    await this.assertServerOwner(serverId, userId);
    const row = await this.database.db
      .insertInto('virtual_machines')
      .values({
        server_id: serverId,
        name: input.name,
        vcpu: input.vcpu ?? 2,
        ram_gb: input.ramGb ?? 4,
        storage_gb: input.storageGb ?? 40,
        os: input.os ?? 'Ubuntu 24.04',
        status: input.status ?? 'running',
        ip_address: input.ipAddress ?? null,
        notes: input.notes ?? null,
        updated_at: new Date(),
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return toVmDto(row);
  }

  async updateVm(
    serverId: string,
    vmId: string,
    userId: string,
    input: UpdateVmInput,
  ): Promise<VirtualMachineDto> {
    await this.assertServerOwner(serverId, userId);
    const row = await this.database.db
      .updateTable('virtual_machines')
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.vcpu !== undefined ? { vcpu: input.vcpu } : {}),
        ...(input.ramGb !== undefined ? { ram_gb: input.ramGb } : {}),
        ...(input.storageGb !== undefined ? { storage_gb: input.storageGb } : {}),
        ...(input.os !== undefined ? { os: input.os } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.ipAddress !== undefined ? { ip_address: input.ipAddress } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        updated_at: new Date(),
      })
      .where('id', '=', vmId)
      .where('server_id', '=', serverId)
      .returningAll()
      .executeTakeFirst();

    if (!row) throw new NotFoundException('Virtual machine not found');
    return toVmDto(row);
  }

  async deleteVm(serverId: string, vmId: string, userId: string): Promise<{ deleted: true }> {
    await this.assertServerOwner(serverId, userId);
    await this.database.db
      .deleteFrom('virtual_machines')
      .where('id', '=', vmId)
      .where('server_id', '=', serverId)
      .execute();
    return { deleted: true };
  }

  async addK8sCluster(
    serverId: string,
    userId: string,
    input: CreateK8sClusterInput,
  ): Promise<K8sClusterDto> {
    await this.assertServerOwner(serverId, userId);
    const row = await this.database.db
      .insertInto('k8s_clusters')
      .values({
        server_id: serverId,
        vm_id: input.vmId ?? null,
        name: input.name,
        version: input.version ?? '1.31',
        node_role: input.nodeRole ?? 'worker',
        status: input.status ?? 'active',
        pod_cidr: input.podCidr ?? null,
        metadata: JSON.stringify(input.metadata ?? []),
        updated_at: new Date(),
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return toK8sDto(row);
  }

  async updateK8sCluster(
    serverId: string,
    clusterId: string,
    userId: string,
    input: UpdateK8sClusterInput,
  ): Promise<K8sClusterDto> {
    await this.assertServerOwner(serverId, userId);
    const row = await this.database.db
      .updateTable('k8s_clusters')
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.version !== undefined ? { version: input.version } : {}),
        ...(input.nodeRole !== undefined ? { node_role: input.nodeRole } : {}),
        ...(input.vmId !== undefined ? { vm_id: input.vmId } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.podCidr !== undefined ? { pod_cidr: input.podCidr } : {}),
        ...(input.metadata !== undefined ? { metadata: JSON.stringify(input.metadata) } : {}),
        updated_at: new Date(),
      })
      .where('id', '=', clusterId)
      .where('server_id', '=', serverId)
      .returningAll()
      .executeTakeFirst();

    if (!row) throw new NotFoundException('Kubernetes cluster not found');
    return toK8sDto(row);
  }

  async deleteK8sCluster(
    serverId: string,
    clusterId: string,
    userId: string,
  ): Promise<{ deleted: true }> {
    await this.assertServerOwner(serverId, userId);
    await this.database.db
      .deleteFrom('k8s_clusters')
      .where('id', '=', clusterId)
      .where('server_id', '=', serverId)
      .execute();
    return { deleted: true };
  }
}
