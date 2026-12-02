export async function up(knex) {
  await knex.schema.alterTable('user_documents', (table) => {
    table.boolean('shared_with_recruiters').notNullable().defaultTo(false);
  });
}

export async function down(knex) {
  await knex.schema.alterTable('user_documents', (table) => {
    table.dropColumn('shared_with_recruiters');
  });
}
