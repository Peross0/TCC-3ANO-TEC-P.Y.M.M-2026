export async function up(knex) {
  if (await knex.schema.hasTable('activity_logs')) return;

  // Sem FK para users: os registros precisam ser preservados mesmo que a conta seja desativada/removida.
  await knex.schema.raw(`
    CREATE TABLE activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NULL,
      user_name VARCHAR(255) NOT NULL,
      account_type TEXT NOT NULL CHECK(account_type IN ('CANDIDATE', 'RECRUITER', 'ADMIN')),
      action VARCHAR(60) NOT NULL,
      category VARCHAR(40) NOT NULL DEFAULT 'OTHER',
      description VARCHAR(500) NOT NULL,
      source TEXT NOT NULL DEFAULT 'UNKNOWN' CHECK(source IN ('MOBILE', 'WEB', 'UNKNOWN')),
      related_type VARCHAR(40) NULL,
      related_id INTEGER NULL,
      created_at DATETIME NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
    )
  `);
  await knex.schema.raw('CREATE INDEX idx_activity_created ON activity_logs(created_at DESC, id DESC)');
  await knex.schema.raw('CREATE INDEX idx_activity_user ON activity_logs(user_id)');
  await knex.schema.raw('CREATE INDEX idx_activity_category ON activity_logs(category, created_at)');
  await knex.schema.raw('CREATE INDEX idx_activity_account ON activity_logs(account_type, created_at)');
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('activity_logs');
}
