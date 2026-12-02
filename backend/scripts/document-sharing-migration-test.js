import assert from 'node:assert/strict';
import Knex from 'knex';
import { NodeSqliteClient } from '../src/db/dialects/NodeSqliteClient.js';
import * as migration from '../src/db/migrations/20261202000024_add_document_sharing.js';

const knex = Knex({
  client: NodeSqliteClient,
  connection: { filename: ':memory:' },
  useNullAsDefault: true,
});

try {
  await knex.schema.createTable('user_documents', (table) => {
    table.increments('id').primary();
    table.string('original_name').notNullable();
  });
  await knex('user_documents').insert({ original_name: 'existente.pdf' });
  await migration.up(knex);
  const existing = await knex('user_documents').first();
  assert.equal(existing.original_name, 'existente.pdf');
  assert.equal(existing.shared_with_recruiters, 0);
  await knex('user_documents').insert({ original_name: 'novo.pdf' });
  const added = await knex('user_documents').where({ original_name: 'novo.pdf' }).first();
  assert.equal(added.shared_with_recruiters, 0);
  await migration.down(knex);
  assert.equal(await knex.schema.hasColumn('user_documents', 'shared_with_recruiters'), false);
  assert.equal((await knex('user_documents')).length, 2);
  console.log('Migração de compartilhamento: documentos preservados e privados por padrão.');
} finally {
  await knex.destroy();
}
