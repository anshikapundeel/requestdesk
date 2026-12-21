import { readdirSync, readFileSync } from 'node:fs';
import { tx, db } from './lib/core';
await tx(async c => {
  await c.query('select pg_advisory_xact_lock(1)');
  await c.query('create table if not exists migrations(name text primary key)');
  for (const f of readdirSync('db').sort()) {
    if ((await c.query('select 1 from migrations where name=$1', [f])).rowCount) continue;
    await c.query(readFileSync(`db/${f}`, 'utf8'));
    await c.query('insert into migrations values($1)', [f]);
  }
});
await db.end();
