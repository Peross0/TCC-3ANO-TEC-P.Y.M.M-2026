import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

const baseUrl = process.env.API_URL || 'http://localhost:3000';
const databasePath = process.env.DATABASE_PATH || './data/conectafacil.db';

// Remove usuários, vagas e logs criados por este teste (inclusive de execuções interrompidas)
function purgeTestData() {
  const db = new DatabaseSync(databasePath);
  try {
    const ids = db.prepare("SELECT id FROM users WHERE email LIKE 'act-%@t.test'").all().map((u) => u.id);
    for (const id of ids) {
      const vacancies = db.prepare('SELECT id FROM vacancies WHERE user_id = ?').all(id).map((v) => v.id);
      for (const vid of vacancies) {
        db.prepare('DELETE FROM messages WHERE application_id IN (SELECT id FROM interests WHERE vacancy_id = ?)').run(vid);
        db.prepare('DELETE FROM saved_vacancies WHERE vacancy_id = ?').run(vid);
        db.prepare('DELETE FROM interests WHERE vacancy_id = ?').run(vid);
        db.prepare('DELETE FROM vacancies WHERE id = ?').run(vid);
      }
      db.prepare('DELETE FROM messages WHERE sender_id = ?').run(id);
      db.prepare('DELETE FROM messages WHERE application_id IN (SELECT id FROM interests WHERE user_id = ?)').run(id);
      db.prepare('DELETE FROM saved_vacancies WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM interests WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM activity_logs WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM users WHERE id = ?').run(id);
    }
    db.prepare("DELETE FROM activity_logs WHERE user_name LIKE 'Candidato Atividade %' OR user_name LIKE 'Empresa Atividade %'").run();
  } finally {
    db.close();
  }
}
purgeTestData();

async function request(path, { token, body, method, platform } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: method || (body ? 'POST' : 'GET'),
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(platform ? { 'x-client-platform': platform } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, data: await response.json().catch(() => null) };
}
const ok = (r, s, label) => assert.equal(r.status, s, `${label}: esperado ${s}, recebido ${r.status} ${JSON.stringify(r.data)}`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const stamp = Date.now();
const pass = 'Senha123!';

function makeCpf() {
  const digits = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  for (const size of [9, 10]) {
    const sum = digits.reduce((acc, d, i) => acc + d * (size + 1 - i), 0);
    digits.push(((sum * 10) % 11) % 10);
  }
  return digits.join('');
}

const adminToken = (await request('/api/auth/login', { body: { email: 'admin@admin.com', password: pass } })).data.token;
const logs = async (query = '') => {
  await sleep(250);
  const r = await request(`/api/admin/activity-logs?limit=100${query}`, { token: adminToken });
  ok(r, 200, 'lista de atividades');
  return r.data;
};

// Cadastros (mobile e web)
const cand = await request('/api/auth/register', {
  platform: 'mobile',
  body: { email: `act-c-${stamp}@t.test`, password: pass, full_name: `Candidato Atividade ${stamp}`, user_type: 'CANDIDATE', document_type: 'CPF', document_number: makeCpf() },
});
ok(cand, 201, 'cadastro candidato');
const comp = await request('/api/auth/register', {
  platform: 'web',
  body: { email: `act-r-${stamp}@t.test`, password: pass, full_name: 'Responsável', company_name: `Empresa Atividade ${stamp}`, user_type: 'RECRUITER' },
});
ok(comp, 201, 'cadastro empresa');
const candToken = cand.data.token;
const compToken = comp.data.token;

// Cadastro com dados inválidos não pode gerar registro
ok(await request('/api/auth/register', { body: { email: 'x' } }), 400, 'cadastro inválido');
ok(await request('/api/auth/login', { body: { email: `act-c-${stamp}@t.test`, password: 'errada123!' } }), 401, 'login inválido');

ok(await request('/api/auth/login', { platform: 'mobile', body: { email: `act-c-${stamp}@t.test`, password: pass } }), 200, 'login');
ok(await request('/api/candidates/profile', { method: 'PUT', token: candToken, platform: 'mobile', body: { course: 'Perfil atualizado no teste' } }), 200, 'perfil candidato');
ok(await request('/api/recruiters/company', { method: 'PUT', token: compToken, platform: 'web', body: { company_name: `Empresa Atividade ${stamp}`, company_description: 'Descrição atualizada no teste.', company_sector: 'Tecnologia', location: 'São Paulo - SP' } }), 200, 'perfil empresa');

const vac = await request('/api/recruiters/vacancies', {
  token: compToken, platform: 'mobile',
  body: {
    job_title: 'Vaga atividade', company_name: `Empresa Atividade ${stamp}`, company_description: 'Empresa de teste de atividades.',
    company_sector: 'Tecnologia', job_description: 'Vaga temporária para o teste de histórico de atividades.',
    location: 'São Paulo - SP', work_model: 'HYBRID', contract_type: 'CLT', salary_min: 5000, salary_max: 7000,
  },
});
ok(vac, 201, 'publicar vaga');
const vacancyId = vac.data.id ?? vac.data.vacancy?.id;
assert.ok(vacancyId, 'id da vaga não retornado');

ok(await request(`/api/recruiters/vacancies/${vacancyId}`, { method: 'PUT', token: compToken, platform: 'mobile', body: { status: 'CLOSED' } }), 200, 'desativar vaga');
ok(await request(`/api/recruiters/vacancies/${vacancyId}`, { method: 'PUT', token: compToken, platform: 'mobile', body: { benefits: 'Vale refeição' } }), 200, 'editar vaga');
ok(await request(`/api/recruiters/vacancies/${vacancyId}`, { method: 'PUT', token: compToken, platform: 'mobile', body: { status: 'OPEN' } }), 200, 'reativar vaga');
// Edição bloqueada (vaga ativa) não pode gerar registro
ok(await request(`/api/recruiters/vacancies/${vacancyId}`, { method: 'PUT', token: compToken, platform: 'mobile', body: { benefits: 'Bloqueado' } }), 409, 'edição bloqueada');

ok(await request(`/api/candidates/vacancies/${vacancyId}/favorite`, { method: 'PUT', token: candToken, platform: 'mobile', body: undefined }), 201, 'favoritar');
ok(await request(`/api/candidates/vacancies/${vacancyId}/apply`, { token: candToken, platform: 'mobile', body: {} }), 201, 'candidatar');
ok(await request('/api/feedback', { token: candToken, platform: 'mobile', body: { category: 'PRAISE', subject: 'Teste de atividade', message: 'Feedback de teste do histórico.' } }), 201, 'feedback');
ok(await request('/api/users/me/preferences', { method: 'PUT', token: candToken, platform: 'mobile', body: { theme: 'light' } }), 200, 'tema claro');
ok(await request('/api/users/me/preferences', { method: 'PUT', token: candToken, platform: 'mobile', body: { theme: 'light' } }), 200, 'tema repetido');
ok(await request('/api/auth/logout', { token: candToken, platform: 'mobile', body: {} }), 200, 'logout');

const all = await logs(`&search=${stamp}`);
const mine = (await logs('')).data.filter((l) => [`Candidato Atividade ${stamp}`, `Empresa Atividade ${stamp}`].includes(l.user_name));
const has = (action, type, source) => mine.some((l) => l.action === action && l.account_type === type && (!source || l.source === source));

assert.ok(has('REGISTER', 'CANDIDATE', 'MOBILE'), 'cadastro candidato (mobile)');
assert.ok(has('REGISTER', 'RECRUITER', 'WEB'), 'cadastro empresa (web)');
assert.ok(has('LOGIN', 'CANDIDATE', 'MOBILE'), 'login');
assert.ok(has('PROFILE_UPDATE', 'CANDIDATE'), 'perfil candidato');
assert.ok(has('COMPANY_UPDATE', 'RECRUITER', 'WEB'), 'perfil empresa (web)');
assert.ok(has('VACANCY_CREATE', 'RECRUITER', 'MOBILE'), 'publicação de vaga');
assert.ok(has('VACANCY_CLOSE', 'RECRUITER'), 'desativação de vaga');
assert.ok(has('VACANCY_UPDATE', 'RECRUITER'), 'edição de vaga');
assert.ok(has('VACANCY_REOPEN', 'RECRUITER'), 'reativação de vaga');
assert.ok(has('FAVORITE_ADD', 'CANDIDATE'), 'favorito');
assert.ok(has('VACANCY_APPLY', 'CANDIDATE'), 'candidatura');
assert.ok(has('FEEDBACK_SENT', 'CANDIDATE', 'MOBILE'), 'feedback');
assert.ok(has('LOGOUT', 'CANDIDATE', 'MOBILE'), 'logout');
assert.equal(mine.filter((l) => l.action === 'THEME_CHANGE').length, 1, 'tema: um único registro (sem duplicar)');
assert.equal(mine.filter((l) => l.action === 'VACANCY_UPDATE').length, 1, 'edição bloqueada não é registrada');
assert.equal(mine.filter((l) => l.action === 'REGISTER').length, 2, 'cadastro inválido não é registrado');
assert.equal(mine.filter((l) => l.action === 'LOGIN').length, 1, 'login inválido não é registrado');
const created = mine.find((l) => l.action === 'VACANCY_CREATE');
assert.equal(created.related_id, vacancyId);
assert.equal(created.related_type, 'vacancy');
assert.ok(Math.abs(Date.now() - new Date(created.created_at).getTime()) < 120000, 'horário gravado corretamente');
assert.ok(!JSON.stringify(all).match(/password|token|hash/i), 'sem dados sensíveis');

// Filtros, paginação e resumo
const onlyCompanies = await logs('&account_type=RECRUITER');
assert.ok(onlyCompanies.data.every((l) => l.account_type === 'RECRUITER'));
const onlyFeedback = await logs('&category=FEEDBACK');
assert.ok(onlyFeedback.data.length >= 1 && onlyFeedback.data.every((l) => l.category === 'FEEDBACK'));
const byDate = await logs(`&date_from=${new Date().toISOString().slice(0, 10)}&date_to=${new Date().toISOString().slice(0, 10)}`);
assert.ok(byDate.data.length >= 1);
const page = await request('/api/admin/activity-logs?limit=2&page=1', { token: adminToken });
assert.equal(page.data.data.length, 2);
assert.ok(page.data.summary.total >= page.data.summary.candidates + page.data.summary.companies);
const sorted = page.data.data.map((l) => l.created_at);
assert.deepEqual([...sorted].sort().reverse(), sorted, 'ordem do mais recente ao mais antigo');

// Permissões
ok(await request('/api/admin/activity-logs', { token: candToken }), 403, 'candidato bloqueado');
ok(await request('/api/admin/activity-logs', { token: compToken }), 403, 'empresa bloqueada');
ok(await request('/api/admin/activity-logs'), 401, 'anônimo bloqueado');
ok(await request('/api/admin/activity-logs', { token: adminToken, method: 'DELETE' }), 404, 'sem rota de exclusão');
ok(await request('/api/admin/activity-logs/1', { token: adminToken, method: 'PUT', body: {} }), 404, 'sem rota de edição');

console.log(`Atividades: todos os cenários passaram (${all.pagination.total} registros do teste).`);
purgeTestData();
