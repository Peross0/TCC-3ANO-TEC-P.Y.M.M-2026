import assert from 'node:assert/strict';

const baseUrl = process.env.API_URL || 'http://localhost:3000';

async function request(path, { token, body, method } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: method || (body ? 'POST' : 'GET'),
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, data: await response.json().catch(() => null) };
}

const expectStatus = (r, s, label) => assert.equal(r.status, s, `${label}: esperado ${s}, recebido ${r.status} ${JSON.stringify(r.data)}`);

async function login(email) {
  const r = await request('/api/auth/login', { body: { email, password: 'Senha123!' } });
  expectStatus(r, 200, `login ${email}`);
  return r.data.token;
}

const admin = await login('admin@admin.com');
const candidate = await login('candidate@test.com');
const recruiter = await login('recruiter@test.com');

const payload = (subject) => ({ category: 'SUGGESTION', subject, message: 'Mensagem de teste automatizado do feedback.' });
const tag = `teste-${Date.now()}`;

expectStatus(await request('/api/feedback', { body: payload('x') }), 401, 'sem autenticação');
expectStatus(await request('/api/feedback', { token: candidate, body: { category: 'X', subject: 'a', message: 'b' } }), 400, 'validação');
expectStatus(await request('/api/feedback', { token: admin, body: payload(tag) }), 403, 'admin não envia');

const c = await request('/api/feedback', { token: candidate, body: payload(`${tag}-candidato`) });
expectStatus(c, 201, '1. candidato envia');
const r = await request('/api/feedback', { token: recruiter, body: payload(`${tag}-empresa`) });
expectStatus(r, 201, '2. empresa envia');

const list = await request(`/api/admin/feedbacks?search=${tag}`, { token: admin });
expectStatus(list, 200, '4. admin lista');
assert.equal(list.data.data.length, 2);
const byType = Object.fromEntries(list.data.data.map((f) => [f.subject, f.user_type]));
assert.equal(byType[`${tag}-candidato`], 'CANDIDATE', '3. tipo candidato');
assert.equal(byType[`${tag}-empresa`], 'RECRUITER', '3. tipo empresa');
assert.ok(list.data.summary.total >= 2);
const onlyCompanies = await request(`/api/admin/feedbacks?user_type=RECRUITER&search=${tag}`, { token: admin });
assert.equal(onlyCompanies.data.data.length, 1);

expectStatus(await request('/api/admin/feedbacks', { token: candidate }), 403, '11. candidato no painel');
expectStatus(await request('/api/admin/feedbacks', { token: recruiter }), 403, '11. empresa no painel');
expectStatus(await request('/api/admin/feedbacks'), 401, '11. anônimo no painel');

expectStatus(await request(`/api/admin/feedbacks/${c.data.id}/status`, { token: admin, method: 'PATCH', body: { status: 'IN_REVIEW' } }), 200, '5. status');
const resp = await request(`/api/admin/feedbacks/${c.data.id}/response`, { token: admin, method: 'PUT', body: { response: 'Obrigado pelo retorno!' } });
expectStatus(resp, 200, '6. responder');
assert.equal(resp.data.status, 'ANSWERED');

const mine = await request(`/api/feedback/mine/${c.data.id}`, { token: candidate });
expectStatus(mine, 200, '7. candidato consulta');
assert.equal(mine.data.admin_response, 'Obrigado pelo retorno!');
assert.equal(mine.data.user_id, undefined);
expectStatus(await request(`/api/feedback/mine/${r.data.id}`, { token: recruiter }), 200, '8. empresa consulta');

expectStatus(await request(`/api/feedback/mine/${c.data.id}`, { token: recruiter }), 404, '9/10. acesso cruzado');
expectStatus(await request(`/api/feedback/mine/${r.data.id}`, { token: candidate }), 404, '9/10. acesso cruzado');
const ownList = await request('/api/feedback/mine', { token: candidate });
assert.ok(ownList.data.data.every((f) => f.id !== r.data.id));

const retry = await request('/api/admin/feedbacks/notifications/retry', { token: admin, body: {} });
expectStatus(retry, 200, 'reenvio de notificações');

console.log('Feedback: todos os cenários passaram.', JSON.stringify(retry.data));
