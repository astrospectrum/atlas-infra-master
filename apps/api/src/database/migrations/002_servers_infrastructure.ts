import { Kysely, sql, type Migration } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('servers')
    .addColumn('id', 'uuid', (col) =>
      col.primaryKey().defaultTo(sql`gen_random_uuid()`),
    )
    .addColumn('user_id', 'uuid', (col) =>
      col.notNull().references('users.id').onDelete('cascade'),
    )
    .addColumn('name', 'text', (col) => col.notNull())
    .addColumn('hostname', 'text')
    .addColumn('environment', 'text', (col) => col.notNull().defaultTo('Production'))
    .addColumn('tags', 'jsonb', (col) => col.notNull().defaultTo(sql`'[]'::jsonb`))
    .addColumn('os', 'text')
    .addColumn('cpu_model', 'text')
    .addColumn('cpu_cores', 'integer')
    .addColumn('ram_gb', 'double precision')
    .addColumn('ram_type', 'text')
    .addColumn('storage_gb', 'double precision')
    .addColumn('storage_type', 'text')
    .addColumn('gpus', 'jsonb', (col) => col.notNull().defaultTo(sql`'[]'::jsonb`))
    .addColumn('network_speed', 'text')
    .addColumn('location', 'text')
    .addColumn('provider', 'text')
    .addColumn('metadata', 'jsonb', (col) => col.notNull().defaultTo(sql`'[]'::jsonb`))
    .addColumn('created_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`now()`),
    )
    .addColumn('updated_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`now()`),
    )
    .execute();

  await db.schema
    .createIndex('idx_servers_user_id')
    .on('servers')
    .column('user_id')
    .execute();

  await db.schema
    .createTable('virtual_machines')
    .addColumn('id', 'uuid', (col) =>
      col.primaryKey().defaultTo(sql`gen_random_uuid()`),
    )
    .addColumn('server_id', 'uuid', (col) =>
      col.notNull().references('servers.id').onDelete('cascade'),
    )
    .addColumn('name', 'text', (col) => col.notNull())
    .addColumn('vcpu', 'integer', (col) => col.notNull().defaultTo(2))
    .addColumn('ram_gb', 'double precision', (col) => col.notNull().defaultTo(4))
    .addColumn('storage_gb', 'double precision', (col) => col.notNull().defaultTo(40))
    .addColumn('os', 'text', (col) => col.notNull().defaultTo('Ubuntu 24.04'))
    .addColumn('status', 'text', (col) => col.notNull().defaultTo('running'))
    .addColumn('ip_address', 'text')
    .addColumn('notes', 'text')
    .addColumn('created_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`now()`),
    )
    .addColumn('updated_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`now()`),
    )
    .execute();

  await db.schema
    .createIndex('idx_virtual_machines_server_id')
    .on('virtual_machines')
    .column('server_id')
    .execute();

  await db.schema
    .createTable('k8s_clusters')
    .addColumn('id', 'uuid', (col) =>
      col.primaryKey().defaultTo(sql`gen_random_uuid()`),
    )
    .addColumn('server_id', 'uuid', (col) =>
      col.notNull().references('servers.id').onDelete('cascade'),
    )
    .addColumn('vm_id', 'uuid', (col) =>
      col.references('virtual_machines.id').onDelete('set null'),
    )
    .addColumn('name', 'text', (col) => col.notNull())
    .addColumn('version', 'text', (col) => col.notNull().defaultTo('1.31'))
    .addColumn('node_role', 'text', (col) => col.notNull().defaultTo('worker'))
    .addColumn('status', 'text', (col) => col.notNull().defaultTo('active'))
    .addColumn('pod_cidr', 'text')
    .addColumn('metadata', 'jsonb', (col) => col.notNull().defaultTo(sql`'[]'::jsonb`))
    .addColumn('created_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`now()`),
    )
    .addColumn('updated_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`now()`),
    )
    .execute();

  await db.schema
    .createIndex('idx_k8s_clusters_server_id')
    .on('k8s_clusters')
    .column('server_id')
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('k8s_clusters').ifExists().execute();
  await db.schema.dropTable('virtual_machines').ifExists().execute();
  await db.schema.dropTable('servers').ifExists().execute();
}

export const serversInfrastructureMigration: Migration = { up, down };
