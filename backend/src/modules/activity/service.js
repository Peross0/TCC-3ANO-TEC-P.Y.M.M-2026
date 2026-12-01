import { getKnex } from '../../config/database.js';

export const ACTION_LABELS = {
  REGISTER: 'Cadastro de conta',
  LOGIN: 'Login',
  LOGOUT: 'Logout',
  PASSWORD_CHANGE: 'Alteração de senha',
  PROFILE_UPDATE: 'Edição de perfil',
  COMPANY_UPDATE: 'Edição de perfil empresarial',
  COMPANY_LOGO_UPDATE: 'Atualização do logotipo',
  AVATAR_UPDATE: 'Atualização da foto de perfil',
  RESUME_UPLOAD: 'Envio de documento/currículo',
  DOCUMENT_DELETE: 'Remoção de documento',
  VACANCY_CREATE: 'Publicação de vaga',
  VACANCY_UPDATE: 'Edição de vaga',
  VACANCY_CLOSE: 'Desativação de vaga',
  VACANCY_REOPEN: 'Reativação de vaga',
  VACANCY_DELETE: 'Exclusão de vaga',
  VACANCY_APPLY: 'Candidatura a vaga',
  APPLICATION_CANCEL: 'Cancelamento de candidatura',
  APPLICATION_STATUS_UPDATE: 'Gerenciamento de candidatura',
  FAVORITE_ADD: 'Vaga salva nos favoritos',
  FAVORITE_REMOVE: 'Vaga removida dos favoritos',
  MESSAGE_SENT: 'Envio de mensagem',
  FEEDBACK_SENT: 'Envio de feedback',
  SETTINGS_UPDATE: 'Alteração de configurações',
  THEME_CHANGE: 'Alteração de tema',
};

export const CATEGORIES = [
  'REGISTER', 'LOGIN', 'PROFILE', 'VACANCY_CREATE', 'VACANCY_EDIT',
  'VACANCY_DEACTIVATE', 'MESSAGE', 'FEEDBACK', 'OTHER',
];

const SOURCES = { mobile: 'MOBILE', web: 'WEB' };
export const detectSource = (req) => SOURCES[String(req.headers['x-client-platform'] || '').toLowerCase()] || 'UNKNOWN';

const DEDUPE_WINDOW_MS = 2000;

/**
 * Registra uma atividade já concluída com sucesso. Nunca lança erro: uma falha
 * no log não pode comprometer a operação principal. Recebe apenas metadados
 * (nunca corpo de requisição, senhas ou tokens).
 */
export async function logActivity({ userId, action, description, source = 'UNKNOWN', category = 'OTHER', relatedType = null, relatedId = null }) {
  try {
    if (!userId || !action) return;
    const knex = getKnex();
    const user = await knex('users').where({ id: userId }).first('full_name', 'company_name', 'user_type');
    if (!user) return;

    const since = new Date(Date.now() - DEDUPE_WINDOW_MS).toISOString();
    const duplicate = await knex('activity_logs')
      .where({ user_id: userId, action, source })
      .where((q) => (relatedId == null ? q.whereNull('related_id') : q.where('related_id', relatedId)))
      .where('created_at', '>=', since.replace(/\.\d+Z$/, 'Z'))
      .first('id');
    if (duplicate) return;

    await knex('activity_logs').insert({
      user_id: userId,
      user_name: (user.user_type === 'RECRUITER' ? user.company_name || user.full_name : user.full_name) || 'Usuário',
      account_type: user.user_type,
      action,
      category,
      description: String(typeof description === 'function' ? description(user.user_type) : description).slice(0, 500),
      source,
      related_type: relatedType,
      related_id: relatedId,
      created_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
    });
  } catch (error) {
    console.error(`[activity] Falha ao registrar atividade ${action}: ${error?.code || error?.name || 'erro'}`);
  }
}

export async function listActivities({ account_type, category, search, date_from, date_to, page, limit }) {
  const knex = getKnex();
  const base = () => {
    const q = knex('activity_logs');
    if (account_type) q.where('account_type', account_type);
    if (category) q.where('category', category);
    if (date_from) q.where('created_at', '>=', `${date_from}T00:00:00Z`);
    if (date_to) q.where('created_at', '<=', `${date_to}T23:59:59Z`);
    if (search) {
      const like = `%${search.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
      const actionCodes = Object.entries(ACTION_LABELS)
        .filter(([, label]) => label.toLowerCase().includes(search.toLowerCase()))
        .map(([code]) => code);
      q.where((w) => {
        w.whereRaw("user_name LIKE ? ESCAPE '\\'", [like])
          .orWhereRaw("description LIKE ? ESCAPE '\\'", [like]);
        if (actionCodes.length) w.orWhereIn('action', actionCodes);
      });
    }
    return q;
  };

  const [{ total }] = await base().count({ total: 'id' });
  const rows = await base()
    .select('id', 'user_id', 'user_name', 'account_type', 'action', 'category', 'description', 'source', 'related_type', 'related_id', 'created_at')
    .orderBy('created_at', 'desc').orderBy('id', 'desc')
    .limit(limit).offset((page - 1) * limit);

  const counts = await knex('activity_logs').select('account_type').count({ total: 'id' }).groupBy('account_type');
  const summary = { total: 0, candidates: 0, companies: 0 };
  for (const row of counts) {
    summary.total += Number(row.total);
    if (row.account_type === 'CANDIDATE') summary.candidates = Number(row.total);
    if (row.account_type === 'RECRUITER') summary.companies = Number(row.total);
  }

  return {
    data: rows.map((row) => ({ ...row, action_label: ACTION_LABELS[row.action] || row.action })),
    summary,
    pagination: { page, limit, total: Number(total), pages: Math.max(1, Math.ceil(Number(total) / limit)) },
  };
}
