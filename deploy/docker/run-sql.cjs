// Runs one SQL file against DATABASE_URL (the migrate Job: deploy/postgres/grant-app.sql), so the
// image needs no psql. Usage: node deploy-sql/run-sql.cjs FILE
'use strict';
const fs = require('node:fs');
const { Client } = require('pg');

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error('usage: run-sql.cjs FILE');
  const sql = fs.readFileSync(file, 'utf8');
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query(sql);
    console.log(`${file} applied.`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('run-sql failed:', err.message);
  process.exit(1);
});
