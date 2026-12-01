import { getKnex } from '../../config/database.js';
import { verifyToken } from '../../utils/jwt.js';
import { detectSource, logActivity } from './service.js';

const who = (candidate, company) => (type) => (type === 'RECRUITER' ? company : candidate);
const same = (text) => () => text;

const PREFERENCE_KEYS = (body) => Object.keys(body || {}).filter((key) => key !== 'theme');
const normalize = (value) => String(typeof value === 'boolean' ? Number(value) : value);

// Cada regra descreve uma ação concluída. A descrição não usa dados do corpo da requisição.
const RULES = [
  { method: 'POST', re: /^\/auth\/register$/, action: 'REGISTER', category: 'REGISTER', actorFromBody: true, description: who('Criou uma conta de candidato.', 'Cadastrou uma nova empresa.') },
  { method: 'POST', re: /^\/auth\/login$/, action: 'LOGIN', category: 'LOGIN', actorFromBody: true, description: same('Realizou login na plataforma.') },
  { method: 'POST', re: /^\/auth\/logout$/, action: 'LOGOUT', category: 'LOGIN', description: same('Encerrou a sessão.') },
  { method: 'POST', re: /^\/auth\/change-password(-with-session)?$/, action: 'PASSWORD_CHANGE', description: same('Alterou a senha da conta.') },
  { method: 'PUT', re: /^\/candidates\/profile$/, action: 'PROFILE_UPDATE', category: 'PROFILE', description: same('Atualizou as informações do próprio perfil.') },
  { method: 'PUT', re: /^\/recruiters\/profile$/, action: 'PROFILE_UPDATE', category: 'PROFILE', description: same('Atualizou as informações do perfil da conta.') },
  { method: 'PUT', re: /^\/recruiters\/company$/, action: 'COMPANY_UPDATE', category: 'PROFILE', description: same('Atualizou as informações da empresa.') },
  { method: 'POST', re: /^\/recruiters\/company\/logo$/, action: 'COMPANY_LOGO_UPDATE', category: 'PROFILE', description: same('Atualizou o logotipo da empresa.') },
  { method: 'POST', re: /^\/users\/me\/avatar$/, action: 'AVATAR_UPDATE', category: 'PROFILE', description: same('Atualizou a foto de perfil.') },
  { method: 'POST', re: /^\/users\/me\/documents$/, action: 'RESUME_UPLOAD', category: 'PROFILE', description: who('Enviou ou atualizou um currículo/documento.', 'Enviou um documento da empresa.') },
  { method: 'DELETE', re: /^\/users\/me\/documents\/(\d+)$/, action: 'DOCUMENT_DELETE', category: 'PROFILE', relatedType: 'document', description: same('Removeu um documento do perfil.') },
  { method: 'POST', re: /^\/recruiters\/vacancies$/, action: 'VACANCY_CREATE', category: 'VACANCY_CREATE', relatedType: 'vacancy', description: same('Publicou uma nova oportunidade de emprego.') },
  {
    method: 'PUT', re: /^\/recruiters\/vacancies\/(\d+)$/, relatedType: 'vacancy',
    before: async (req, match) => getKnex()('vacancies').where({ id: Number(match[1]) }).first('status'),
    resolve: (req, before) => {
      const next = req.body?.status;
      if (before?.status === 'OPEN' && next === 'CLOSED') return { action: 'VACANCY_CLOSE', category: 'VACANCY_DEACTIVATE', description: 'Desativou uma vaga anteriormente publicada.' };
      if (before?.status === 'CLOSED' && next === 'OPEN') return { action: 'VACANCY_REOPEN', category: 'VACANCY_EDIT', description: 'Reativou uma vaga anteriormente desativada.' };
      return { action: 'VACANCY_UPDATE', category: 'VACANCY_EDIT', description: 'Editou uma vaga publicada.' };
    },
  },
  { method: 'DELETE', re: /^\/recruiters\/vacancies\/(\d+)$/, action: 'VACANCY_DELETE', category: 'VACANCY_DEACTIVATE', relatedType: 'vacancy', description: same('Excluiu uma vaga.') },
  { method: 'PATCH', re: /^\/recruiters\/vacancies\/(\d+)\/candidates\/(\d+)\/status$/, action: 'APPLICATION_STATUS_UPDATE', relatedType: 'vacancy', description: same('Atualizou o status de uma candidatura.') },
  { method: 'POST', re: /^\/candidates\/vacancies\/(\d+)\/apply$/, action: 'VACANCY_APPLY', relatedType: 'vacancy', description: same('Candidatou-se a uma vaga.') },
  { method: 'DELETE', re: /^\/candidates\/applications\/(\d+)$/, action: 'APPLICATION_CANCEL', relatedType: 'vacancy', description: same('Cancelou uma candidatura.') },
  { method: 'PUT', re: /^\/candidates\/vacancies\/(\d+)\/favorite$/, action: 'FAVORITE_ADD', relatedType: 'vacancy', description: same('Salvou uma vaga nos favoritos.') },
  { method: 'DELETE', re: /^\/candidates\/vacancies\/(\d+)\/favorite$/, action: 'FAVORITE_REMOVE', relatedType: 'vacancy', description: same('Removeu uma vaga dos favoritos.') },
  { method: 'PATCH', re: /^\/candidates\/notifications$/, action: 'SETTINGS_UPDATE', description: same('Alterou as configurações de notificação da conta.') },
  { method: 'POST', re: /^\/messages$/, action: 'MESSAGE_SENT', category: 'MESSAGE', relatedType: 'message', description: same('Enviou uma mensagem.') },
  { method: 'POST', re: /^\/feedback$/, action: 'FEEDBACK_SENT', category: 'FEEDBACK', relatedType: 'feedback', description: same('Enviou um feedback sobre a plataforma.') },
  {
    method: 'PUT', re: /^\/users\/me\/preferences$/,
    before: async (req, match, userId) => getKnex()('user_preferences').where({ user_id: userId }).first(),
    resolve: (req, before) => {
      const body = req.body || {};
      if (body.theme !== undefined && body.theme !== (before?.theme ?? 'dark')) {
        return { action: 'THEME_CHANGE', category: 'OTHER', description: `Alterou o tema do aplicativo para ${body.theme === 'light' ? 'claro' : 'escuro'}.` };
      }
      const changed = PREFERENCE_KEYS(body).some((key) => before && key in before && normalize(before[key]) !== normalize(body[key]));
      return changed ? { action: 'SETTINGS_UPDATE', category: 'OTHER', description: 'Alterou as configurações da conta.' } : null;
    },
  },
];

function tokenUserId(req) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  try {
    return Number(verifyToken(header.slice(7)).sub) || null;
  } catch {
    return null;
  }
}

function pickRelatedId(rule, body, match) {
  if (!rule.relatedType) return null;
  const value = match[1] ?? body?.id ?? body?.vacancy?.id ?? body?.message?.id ?? body?.data?.id;
  return value != null && Number.isInteger(Number(value)) ? Number(value) : null;
}

export function activityLogger(req, res, next) {
  const rule = RULES.find((item) => item.method === req.method && item.re.test(req.path));
  if (!rule) return next();

  const match = req.path.match(rule.re);
  const userId = tokenUserId(req);
  let payload;
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    payload = body;
    return originalJson(body);
  };

  const run = async () => {
    const before = rule.before ? await rule.before(req, match, userId).catch(() => null) : null;
    res.once('finish', () => {
      if (res.statusCode >= 400) return;
      const actorId = rule.actorFromBody ? Number(payload?.user?.id) || userId : userId;
      const resolved = rule.resolve ? rule.resolve(req, before) : { action: rule.action, category: rule.category || 'OTHER', description: null };
      if (!resolved) return;
      const relatedId = pickRelatedId(rule, payload, match);
      logActivity({
        userId: actorId,
        action: resolved.action,
        category: resolved.category,
        description: resolved.description || rule.description,
        source: detectSource(req),
        relatedType: relatedId == null ? null : rule.relatedType || null,
        relatedId,
      });
    });
    next();
  };
  run().catch(() => next());
}
