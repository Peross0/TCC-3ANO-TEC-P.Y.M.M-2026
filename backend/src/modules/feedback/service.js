import { getKnex } from '../../config/database.js';
import { isMailConfigured, sendNewFeedbackEmail } from './mailer.js';

const inFlight = new Set();

const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode });

const userView = (row) => ({
  id: row.id,
  category: row.category,
  subject: row.subject,
  message: row.message,
  status: row.status,
  admin_response: row.admin_response,
  responded_at: row.responded_at,
  created_at: row.created_at,
});

const adminView = (row) => ({
  ...userView(row),
  user_id: row.user_id,
  user_type: row.user_type,
  user_name: row.user_name,
  user_email: row.user_email ?? null,
  notification_sent: Boolean(row.notification_sent_at),
  notification_attempts: row.notification_attempts,
});

export async function notifyAdmin(feedbackId) {
  if (inFlight.has(feedbackId)) return false;
  inFlight.add(feedbackId);
  const knex = getKnex();
  try {
    const feedback = await knex('feedbacks').where({ id: feedbackId }).whereNull('notification_sent_at').first();
    if (!feedback) return false;
    if (!isMailConfigured()) {
      await knex('feedbacks').where({ id: feedbackId }).update({
        notification_error: 'Serviço de e-mail não configurado.',
      });
      console.warn(`[feedback] Notificação #${feedbackId} pendente: serviço de e-mail não configurado.`);
      return false;
    }
    await knex('feedbacks').where({ id: feedbackId }).increment('notification_attempts', 1);
    try {
      await sendNewFeedbackEmail(feedback);
      await knex('feedbacks').where({ id: feedbackId }).update({
        notification_sent_at: new Date().toISOString(),
        notification_error: null,
      });
      return true;
    } catch (error) {
      // Registra apenas o código/tipo do erro para não vazar credenciais ou dados sensíveis.
      const reason = String(error?.code || error?.name || 'ERRO_ENVIO').slice(0, 100);
      await knex('feedbacks').where({ id: feedbackId }).update({ notification_error: reason });
      console.error(`[feedback] Falha ao enviar notificação #${feedbackId}: ${reason}`);
      return false;
    }
  } finally {
    inFlight.delete(feedbackId);
  }
}

export async function createFeedback(user, input) {
  const knex = getKnex();
  const account = await knex('users')
    .where({ id: user.id }).whereNull('deleted_at')
    .select('full_name', 'company_name', 'user_type').first();
  if (!account || !['CANDIDATE', 'RECRUITER'].includes(account.user_type)) {
    throw httpError(403, 'Seu tipo de conta não pode enviar feedback.');
  }
  const userName = account.user_type === 'RECRUITER'
    ? (account.company_name || account.full_name)
    : account.full_name;

  const [id] = await knex('feedbacks').insert({
    user_id: user.id,
    user_type: account.user_type,
    user_name: userName,
    category: input.category,
    subject: input.subject,
    message: input.message,
  });
  const created = await knex('feedbacks').where({ id: typeof id === 'object' ? id.id : id }).first();

  // O e-mail não bloqueia nem invalida o envio: o feedback já está salvo.
  notifyAdmin(created.id).catch(() => {});
  return userView(created);
}

export async function listOwn(userId) {
  const rows = await getKnex()('feedbacks').where({ user_id: userId }).orderBy('created_at', 'desc').orderBy('id', 'desc');
  return { data: rows.map(userView) };
}

export async function getOwn(userId, id) {
  const row = await getKnex()('feedbacks').where({ id, user_id: userId }).first();
  if (!row) throw httpError(404, 'Feedback não encontrado.');
  return userView(row);
}

export async function listAdmin({ user_type, status, search, page, limit }) {
  const knex = getKnex();
  const base = () => {
    const q = knex('feedbacks').leftJoin('users', 'users.id', 'feedbacks.user_id');
    if (user_type) q.where('feedbacks.user_type', user_type);
    if (status) q.where('feedbacks.status', status);
    if (search) {
      const like = `%${search.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
      q.where((w) => w
        .whereRaw("feedbacks.user_name LIKE ? ESCAPE '\\'", [like])
        .orWhereRaw("feedbacks.subject LIKE ? ESCAPE '\\'", [like])
        .orWhereRaw("feedbacks.message LIKE ? ESCAPE '\\'", [like]));
    }
    return q;
  };

  const [{ total }] = await base().count({ total: 'feedbacks.id' });
  const rows = await base()
    .select('feedbacks.*', 'users.email as user_email')
    .orderBy('feedbacks.created_at', 'desc').orderBy('feedbacks.id', 'desc')
    .limit(limit).offset((page - 1) * limit);

  const counts = await knex('feedbacks').select('status').count({ total: 'id' }).groupBy('status');
  const summary = { total: 0, PENDING: 0, IN_REVIEW: 0, ANSWERED: 0, DONE: 0 };
  for (const row of counts) {
    summary[row.status] = Number(row.total);
    summary.total += Number(row.total);
  }

  return {
    data: rows.map(adminView),
    summary,
    pagination: { page, limit, total: Number(total), pages: Math.max(1, Math.ceil(Number(total) / limit)) },
  };
}

async function findAdmin(id) {
  const row = await getKnex()('feedbacks')
    .leftJoin('users', 'users.id', 'feedbacks.user_id')
    .select('feedbacks.*', 'users.email as user_email')
    .where('feedbacks.id', id).first();
  if (!row) throw httpError(404, 'Feedback não encontrado.');
  return row;
}

export async function getAdmin(id) {
  return adminView(await findAdmin(id));
}

export async function updateStatus(id, status) {
  await findAdmin(id);
  await getKnex()('feedbacks').where({ id }).update({ status, updated_at: new Date().toISOString() });
  return getAdmin(id);
}

export async function respond(adminId, id, { response, status }) {
  await findAdmin(id);
  const now = new Date().toISOString();
  await getKnex()('feedbacks').where({ id }).update({
    admin_response: response,
    responded_at: now,
    responded_by: adminId,
    status,
    updated_at: now,
  });
  return getAdmin(id);
}

export async function retryNotifications() {
  const pending = await getKnex()('feedbacks').whereNull('notification_sent_at').select('id');
  let sent = 0;
  for (const { id } of pending) {
    if (await notifyAdmin(id)) sent += 1;
  }
  return { pending: pending.length, sent, configured: isMailConfigured() };
}
