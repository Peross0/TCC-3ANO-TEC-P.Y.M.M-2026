import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

const baseUrl = process.env.API_URL || 'http://localhost:3000';
const databasePath = process.env.DATABASE_PATH || './data/conectafacil.db';
const pass = 'Senha123!';
const stamp = Date.now();

async function request(path, { token, body, method, form, raw } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: method || (body || form ? 'POST' : 'GET'),
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: form || (body ? JSON.stringify(body) : undefined),
  });
  if (raw) return { status: response.status, buffer: Buffer.from(await response.arrayBuffer()), headers: response.headers };
  return { status: response.status, data: await response.json().catch(() => null) };
}
const ok = (r, s, label) => assert.equal(r.status, s, `${label}: esperado ${s}, recebido ${r.status} ${JSON.stringify(r.data)}`);

function makeCpf() {
  const digits = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  for (const size of [9, 10]) {
    const sum = digits.reduce((acc, d, i) => acc + d * (size + 1 - i), 0);
    digits.push(((sum * 10) % 11) % 10);
  }
  return digits.join('');
}

function purge() {
  const db = new DatabaseSync(databasePath);
  try {
    const ids = db.prepare("SELECT id FROM users WHERE email LIKE ?").all(`mp-%-${stamp}@t.test`).map((u) => u.id);
    for (const id of ids) {
      for (const v of db.prepare('SELECT id FROM vacancies WHERE user_id = ?').all(id)) {
        db.prepare('DELETE FROM messages WHERE application_id IN (SELECT id FROM interests WHERE vacancy_id = ?)').run(v.id);
        db.prepare('DELETE FROM saved_vacancies WHERE vacancy_id = ?').run(v.id);
        db.prepare('DELETE FROM interests WHERE vacancy_id = ?').run(v.id);
        db.prepare('DELETE FROM vacancies WHERE id = ?').run(v.id);
      }
      db.prepare('DELETE FROM messages WHERE sender_id = ?').run(id);
      db.prepare('DELETE FROM messages WHERE application_id IN (SELECT id FROM interests WHERE user_id = ?)').run(id);
      db.prepare('DELETE FROM interests WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM saved_vacancies WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM activity_logs WHERE user_id = ?').run(id);
      db.prepare('DELETE FROM users WHERE id = ?').run(id);
    }
  } finally {
    db.close();
  }
}

const created = { documents: [] };
async function cleanup() {
  // remove os arquivos físicos pela API do dono antes de apagar as contas
  for (const { token, id } of created.documents) {
    await request(`/api/users/me/documents/${id}`, { token, method: 'DELETE' });
  }
  purge();
}
async function register(kind, name) {
  const body = kind === 'CANDIDATE'
    ? { email: `mp-c-${name}-${stamp}@t.test`, password: pass, full_name: `Candidato ${name} ${stamp}`, user_type: 'CANDIDATE', document_type: 'CPF', document_number: makeCpf() }
    : { email: `mp-r-${name}-${stamp}@t.test`, password: pass, full_name: `Recrutador ${name}`, company_name: `Empresa MP ${name} ${stamp}`, user_type: 'RECRUITER' };
  const r = await request('/api/auth/register', { body });
  ok(r, 201, `cadastro ${name}`);
  return { token: r.data.token, id: r.data.user.id };
}

async function upload(user, name, content, type) {
  const form = new FormData();
  form.append('document', new Blob([content], { type }), name);
  const r = await request('/api/users/me/documents', { token: user.token, form });
  ok(r, 201, `upload ${name}`);
  created.documents.push({ token: user.token, id: r.data.document.id });
  return r.data.document;
}

try {
  const candA = await register('CANDIDATE', 'A');
  const candB = await register('CANDIDATE', 'B');
  const candC = await register('CANDIDATE', 'C');
  const rec1 = await register('RECRUITER', '1');
  const rec2 = await register('RECRUITER', '2');

  ok(await request('/api/candidates/profile', { token: candA.token, method: 'PUT', body: { course: 'Análise de Sistemas' } }), 200, 'curso do candidato');

  const vac = await request('/api/recruiters/vacancies', {
    token: rec1.token,
    body: {
      job_title: 'Vaga perfil mensagens', company_name: 'Empresa MP 1', company_description: 'Teste.',
      company_sector: 'Tecnologia', job_description: 'Vaga temporária do teste de perfil em mensagens.',
      location: 'São Paulo - SP', work_model: 'HYBRID', contract_type: 'CLT', salary_min: 3000, salary_max: 4000,
    },
  });
  ok(vac, 201, 'publicar vaga');
  const vacancyId = vac.data.id ?? vac.data.vacancy?.id;

  const pdfBytes = Buffer.from('%PDF-1.4\n%conteudo do candidato A\n%%EOF\n');
  const docA = await upload(candA, 'curriculo.pdf', pdfBytes, 'application/pdf');
  const docB = await upload(candB, 'segredo-b.pdf', Buffer.from('%PDF-1.4 privado do B'), 'application/pdf');
  const wordBytes = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0xff]);
  const docWord = await upload(candA, 'arquivo.docx', wordBytes, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  ok(await request(`/api/users/me/documents/${docB.id}`, { token: candB.token, method: 'PATCH', body: { shared_with_recruiters: true } }), 200, 'B compartilha documento');

  ok(await request(`/api/candidates/vacancies/${vacancyId}/apply`, { token: candA.token, body: {} }), 201, 'A se candidata');
  ok(await request(`/api/candidates/vacancies/${vacancyId}/apply`, { token: candC.token, body: {} }), 201, 'C se candidata');

  // Conversa lista o candidato com avatar (campo existe) e o id correto
  const messages = await request('/api/messages', { token: rec1.token });
  ok(messages, 200, 'lista de conversas');
  const convA = messages.data.conversations.find((c) => c.candidate_id === candA.id);
  assert.ok(convA, 'conversa com o candidato A deve existir');
  assert.ok('candidate_avatar_url' in convA, 'conversa expõe candidate_avatar_url');
  ok(await request('/api/messages', { token: rec1.token, body: { application_id: convA.application_id, body: 'Histórico preservado' } }), 201, 'enviar mensagem');

  const privateProfile = await request(`/api/recruiters/candidates/${candA.id}`, { token: rec1.token });
  ok(privateProfile, 200, 'perfil antes do compartilhamento');
  assert.deepEqual(privateProfile.data.documents, [], 'documentos são privados por padrão');
  ok(await request(`/api/recruiters/candidates/${candA.id}/documents/${docA.id}`, { token: rec1.token, raw: true }), 404, 'arquivo privado bloqueado');
  const ownerFile = await request(`/api/users/me/documents/${docA.id}`, { token: candA.token, raw: true });
  assert.ok(ownerFile.buffer.equals(pdfBytes), 'dono acessa arquivo privado íntegro');
  ok(await request(`/api/users/me/documents/${docA.id}`, { token: candA.token, method: 'PATCH', body: { shared_with_recruiters: true } }), 200, 'compartilhar PDF');
  ok(await request(`/api/users/me/documents/${docWord.id}`, { token: candA.token, method: 'PATCH', body: { shared_with_recruiters: true } }), 200, 'compartilhar DOCX');
  ok(await request(`/api/users/me/documents/${docB.id}`, { token: candA.token, method: 'PATCH', body: { shared_with_recruiters: true } }), 404, 'não alterar documento de outro usuário');
  ok(await request(`/api/users/me/documents/${docA.id}`, { token: rec1.token, method: 'PATCH', body: { shared_with_recruiters: true } }), 403, 'recrutador não altera compartilhamento');
  ok(await request(`/api/users/me/documents/${docA.id}`, { token: candA.token, method: 'PATCH', body: { shared_with_recruiters: 'true' } }), 400, 'compartilhamento exige booleano');

  // 1-4: perfil correto com dados reais
  const profile = await request(`/api/recruiters/candidates/${candA.id}`, { token: rec1.token });
  ok(profile, 200, 'perfil de A');
  assert.equal(profile.data.candidate.id, candA.id);
  assert.equal(profile.data.candidate.full_name, `Candidato A ${stamp}`);
  assert.equal(profile.data.candidate.course, 'Análise de Sistemas');
  assert.ok(!('password_hash' in profile.data.candidate), 'sem hash de senha');
  assert.ok(!('document_number' in profile.data.candidate), 'sem CPF do candidato');

  // 5: documentos corretos, sem caminhos internos
  assert.equal(profile.data.documents.length, 2);
  const listedPdf = profile.data.documents.find((document) => document.id === docA.id);
  assert.equal(listedPdf.name, 'curriculo.pdf');
  assert.equal(listedPdf.mime_type, 'application/pdf');
  assert.ok(!JSON.stringify(profile.data).includes('storage_filename'), 'não expõe nome interno do arquivo');
  assert.ok(!JSON.stringify(profile.data.documents).includes('uploads'), 'não expõe caminho interno');

  // 6/7: download íntegro
  const file = await request(`/api/recruiters/candidates/${candA.id}/documents/${docA.id}`, { token: rec1.token, raw: true });
  assert.equal(file.status, 200, 'download do documento');
  assert.ok(file.buffer.equals(pdfBytes), 'conteúdo do arquivo deve ser idêntico');
  assert.equal(file.headers.get('x-content-type-options'), 'nosniff');
  const wordFile = await request(`/api/recruiters/candidates/${candA.id}/documents/${docWord.id}`, { token: rec1.token, raw: true });
  assert.equal(wordFile.status, 200);
  assert.ok(wordFile.buffer.equals(wordBytes), 'outros formatos mantêm os bytes');
  const history = await request('/api/messages', { token: rec1.token });
  assert.ok(history.data.messages.some((message) => message.body === 'Histórico preservado' && message.application_id === convA.application_id));

  ok(await request(`/api/users/me/documents/${docA.id}`, { token: candA.token, method: 'PATCH', body: { shared_with_recruiters: false } }), 200, 'revogar compartilhamento');
  ok(await request(`/api/recruiters/candidates/${candA.id}/documents/${docA.id}`, { token: rec1.token, raw: true }), 404, 'revogação bloqueia download');
  const afterRevocation = await request(`/api/recruiters/candidates/${candA.id}`, { token: rec1.token });
  assert.ok(!afterRevocation.data.documents.some((document) => document.id === docA.id), 'revogação remove da lista');

  // 8: candidato sem documentos
  const profileC = await request(`/api/recruiters/candidates/${candC.id}`, { token: rec1.token });
  ok(profileC, 200, 'perfil de C');
  assert.deepEqual(profileC.data.documents, []);

  // 10: isolamento
  ok(await request(`/api/recruiters/candidates/${candB.id}`, { token: rec1.token }), 404, 'B sem candidatura');
  ok(await request(`/api/recruiters/candidates/${candB.id}/documents/${docB.id}`, { token: rec1.token, raw: true }), 404, 'documento de B bloqueado');
  ok(await request(`/api/recruiters/candidates/${candA.id}/documents/${docB.id}`, { token: rec1.token, raw: true }), 404, 'documento de B via id de A');
  ok(await request(`/api/recruiters/candidates/${candA.id}`, { token: rec2.token }), 404, 'outra empresa sem vínculo');
  ok(await request(`/api/recruiters/candidates/${candA.id}/documents/${docWord.id}`, { token: rec2.token, raw: true }), 404, 'outra empresa não baixa documento compartilhado');
  ok(await request(`/api/recruiters/candidates/${candA.id}`, { token: candB.token }), 403, 'candidato não acessa rota de recrutador');
  ok(await request(`/api/recruiters/candidates/${candA.id}/documents/${docA.id}`, { raw: true }), 401, 'anônimo bloqueado');

  // Recrutador não altera nem exclui documentos do candidato
  ok(await request(`/api/users/me/documents/${docA.id}`, { token: rec1.token, method: 'DELETE' }), 404, 'recrutador não exclui');
  ok(await request(`/api/users/me/documents/${docA.id}`, { token: rec1.token, raw: true }), 404, 'recrutador não baixa pela rota do dono');
  const still = await request(`/api/users/me/documents`, { token: candA.token });
  assert.equal(still.data.documents.length, 2, 'documentos do candidato continuam existindo');
  const db = new DatabaseSync(databasePath, { readOnly: true });
  const storageName = db.prepare('SELECT storage_filename FROM user_documents WHERE id = ?').get(docA.id).storage_filename;
  db.close();
  ok(await request(`/uploads/${storageName}`, { raw: true }), 404, 'arquivo privado fora do diretório público');

  console.log('Perfil/documentos nas mensagens: todos os cenários passaram.');
} finally {
  await cleanup();
}
