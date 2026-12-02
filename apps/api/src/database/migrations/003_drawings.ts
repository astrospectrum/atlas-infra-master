import { Kysely, sql, type Migration } from 'kysely';

/** Free-form Draw canvases, one row per diagram, owned by a single user. */
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('drawings')
    .addColumn('id', 'uuid', (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn('user_id', 'uuid', (col) => col.notNull().references('users.id').onDelete('cascade'))
    .addColumn('title', 'text', (col) => col.notNull())
    .addColumn('elements', 'jsonb', (col) => col.notNull().defaultTo(sql`'[]'::jsonb`))
    .addColumn('created_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn('updated_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
    .addCheckConstraint('drawings_elements_is_array', sql`jsonb_typeof(elements) = 'array'`)
    .execute();

  // The list endpoint reads one user's drawings, newest first.
  await db.schema
    .createIndex('idx_drawings_user_updated')
    .on('drawings')
    .columns(['user_id', 'updated_at desc'])
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('drawings').execute();
}

export const drawingsMigration: Migration = { up, down };
