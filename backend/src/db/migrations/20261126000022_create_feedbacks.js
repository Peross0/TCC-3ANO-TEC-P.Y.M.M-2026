export async function up(knex) {
  if (await knex.schema.hasTable('feedbacks')) return;

  await knex.schema.raw(`
    CREATE TABLE feedbacks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_type TEXT NOT NULL CHECK(user_type IN ('CANDIDATE', 'RECRUITER')),
      user_name VARCHAR(255) NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('SUGGESTION', 'CRITICISM', 'PROBLEM', 'PRAISE', 'OTHER')),
      subject VARCHAR(150) NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'IN_REVIEW', 'ANSWERED', 'DONE')),
      admin_response TEXT NULL,
      responded_at DATETIME NULL,
      responded_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      notification_sent_at DATETIME NULL,
      notification_attempts INTEGER NOT NULL DEFAULT 0,
      notification_error VARCHAR(255) NULL,
      created_at DATETIME NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
      updated_at DATETIME NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
    )
  `);
  await knex.schema.raw('CREATE INDEX idx_feedbacks_user ON feedbacks(user_id)');
  await knex.schema.raw('CREATE INDEX idx_feedbacks_status ON feedbacks(status)');
  await knex.schema.raw('CREATE INDEX idx_feedbacks_created ON feedbacks(created_at)');
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('feedbacks');
}
