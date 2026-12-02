import type {
  Architecture,
  CompanyRole,
  DrawingElementInput,
  GpuSpec,
  MetadataEntry,
  UserRole,
} from '@atlas/shared';
import type { ColumnType, Generated, Insertable, JSONColumnType, Selectable, Updateable } from 'kysely';

export type TimestampColumn = ColumnType<Date, Date | string | undefined, Date | string>;

export interface UsersTable {
  id: Generated<string>;
  email: string;
  name: string;
  avatar_url: string | null;
  google_id: string;
  role: ColumnType<UserRole, UserRole | undefined, UserRole>;
  active_company_id: string | null;
  created_at: ColumnType<Date, Date | string | undefined, never>;
  updated_at: TimestampColumn;
}

export interface CompaniesTable {
  id: Generated<string>;
  name: string;
  slug: string;
  description: ColumnType<string, string | undefined, string>;
  website: string | null;
  owner_id: string;
  created_at: ColumnType<Date, Date | string | undefined, never>;
  updated_at: TimestampColumn;
}

export interface CompanyMembersTable {
  id: Generated<string>;
  company_id: string;
  user_id: string;
  role: CompanyRole;
  joined_at: ColumnType<Date, Date | string | undefined, never>;
}

export interface ArchitecturesTable {
  id: Generated<string>;
  slug: string;
  title: string;
  summary: ColumnType<string, string | undefined, string>;
  is_public: ColumnType<boolean, boolean | undefined, boolean>;
  is_reference: ColumnType<boolean, boolean | undefined, boolean>;
  owner_user_id: string | null;
  company_id: string | null;
  dsl_json: JSONColumnType<Architecture, Architecture | string, Architecture | string>;
  yaml_source: string;
  created_at: ColumnType<Date, Date | string | undefined, never>;
  updated_at: TimestampColumn;
}

export interface ServersTable {
  id: Generated<string>;
  user_id: string;
  name: string;
  hostname: string | null;
  environment: ColumnType<string, string | undefined, string>;
  tags: JSONColumnType<string[], string[] | string, string[] | string>;
  os: string | null;
  cpu_model: string | null;
  cpu_cores: number | null;
  ram_gb: number | null;
  ram_type: string | null;
  storage_gb: number | null;
  storage_type: string | null;
  gpus: JSONColumnType<GpuSpec[], GpuSpec[] | string, GpuSpec[] | string>;
  network_speed: string | null;
  location: string | null;
  provider: string | null;
  metadata: JSONColumnType<MetadataEntry[], MetadataEntry[] | string, MetadataEntry[] | string>;
  created_at: ColumnType<Date, Date | string | undefined, never>;
  updated_at: TimestampColumn;
}

export interface VirtualMachinesTable {
  id: Generated<string>;
  server_id: string;
  name: string;
  vcpu: ColumnType<number, number | undefined, number>;
  ram_gb: ColumnType<number, number | undefined, number>;
  storage_gb: ColumnType<number, number | undefined, number>;
  os: ColumnType<string, string | undefined, string>;
  status: ColumnType<'running' | 'stopped' | 'paused' | 'provisioning', 'running' | 'stopped' | 'paused' | 'provisioning' | undefined, 'running' | 'stopped' | 'paused' | 'provisioning'>;
  ip_address: string | null;
  notes: string | null;
  created_at: ColumnType<Date, Date | string | undefined, never>;
  updated_at: TimestampColumn;
}

export interface K8sClustersTable {
  id: Generated<string>;
  server_id: string;
  vm_id: string | null;
  name: string;
  version: ColumnType<string, string | undefined, string>;
  node_role: ColumnType<'control-plane' | 'worker' | 'all-in-one', 'control-plane' | 'worker' | 'all-in-one' | undefined, 'control-plane' | 'worker' | 'all-in-one'>;
  status: ColumnType<'active' | 'degraded' | 'provisioning' | 'offline', 'active' | 'degraded' | 'provisioning' | 'offline' | undefined, 'active' | 'degraded' | 'provisioning' | 'offline'>;
  pod_cidr: string | null;
  metadata: JSONColumnType<MetadataEntry[], MetadataEntry[] | string, MetadataEntry[] | string>;
  created_at: ColumnType<Date, Date | string | undefined, never>;
  updated_at: TimestampColumn;
}

export interface DrawingsTable {
  id: Generated<string>;
  user_id: string;
  title: string;
  elements: JSONColumnType<DrawingElementInput[], string, string>;
  created_at: ColumnType<Date, Date | string | undefined, never>;
  updated_at: TimestampColumn;
}

export interface Database {
  users: UsersTable;
  companies: CompaniesTable;
  company_members: CompanyMembersTable;
  architectures: ArchitecturesTable;
  servers: ServersTable;
  virtual_machines: VirtualMachinesTable;
  k8s_clusters: K8sClustersTable;
  drawings: DrawingsTable;
}

export type UserRow = Selectable<UsersTable>;
export type NewUserRow = Insertable<UsersTable>;
export type UserUpdate = Updateable<UsersTable>;

export type CompanyRow = Selectable<CompaniesTable>;
export type NewCompanyRow = Insertable<CompaniesTable>;
export type CompanyUpdate = Updateable<CompaniesTable>;

export type CompanyMemberRow = Selectable<CompanyMembersTable>;
export type NewCompanyMemberRow = Insertable<CompanyMembersTable>;

export type ArchitectureRow = Selectable<ArchitecturesTable>;
export type NewArchitectureRow = Insertable<ArchitecturesTable>;
export type ArchitectureUpdate = Updateable<ArchitecturesTable>;

export type ServerRow = Selectable<ServersTable>;
export type NewServerRow = Insertable<ServersTable>;
export type ServerUpdate = Updateable<ServersTable>;

export type VirtualMachineRow = Selectable<VirtualMachinesTable>;
export type NewVirtualMachineRow = Insertable<VirtualMachinesTable>;
export type VirtualMachineUpdate = Updateable<VirtualMachinesTable>;

export type K8sClusterRow = Selectable<K8sClustersTable>;
export type NewK8sClusterRow = Insertable<K8sClustersTable>;
export type K8sClusterUpdate = Updateable<K8sClustersTable>;

export type DrawingRow = Selectable<DrawingsTable>;
