import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';

const root = await mkdtemp(join(tmpdir(), 'conecta-integration-'));
const dbPath = join(root, 'test.db');
const documentDir = join(root, 'documents');
const portServer = createServer();
portServer.listen(0, '127.0.0.1');
await once(portServer, 'listening');
const port = portServer.address().port;
await new Promise((resolve) => portServer.close(resolve));
const base = `http://127.0.0.1:${port}`;
let server;

async function start() {
  server = spawn(process.execPath, ['src/server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, NODE_ENV: 'test', PORT: String(port), DATABASE_PATH: dbPath,
      UPLOAD_DIR: join(root, 'avatars'), DOCUMENT_UPLOAD_DIR: documentDir, MAX_DOCUMENT_MB: '1' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw new Error('Servidor de teste terminou inesperadamente.');
    try {
      if ((await fetch(`${base}/health`)).ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('Servidor de teste não iniciou.');
}

async function stop() {
  if (!server || server.exitCode !== null) return;
  const exited = once(server, 'exit');
  server.kill();
  await exited;
}

async function request(path, { token, body, form, method, platform = 'web' } = {}) {
  const response = await fetch(`${base}/api${path}`, {
    method: method || (body || form ? 'POST' : 'GET'),
    headers: {
      'X-Client-Platform': platform,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: form || (body ? JSON.stringify(body) : undefined),
  });
  const bytes = Buffer.from(await response.arrayBuffer());
  let data;
  try { data = JSON.parse(bytes.toString()); } catch { data = null; }
  return { status: response.status, data, bytes };
}

function expect(response, status) {
  assert.equal(response.status, status, JSON.stringify(response.data));
  return response.data;
}

function form(name, content, type, field = 'document') {
  const data = new FormData();
  data.append(field, new Blob([content], { type }), name);
  return data;
}

function cpf() {
  const digits = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  for (const size of [9, 10]) {
    const sum = digits.reduce((total, digit, index) => total + digit * (size + 1 - index), 0);
    digits.push(((sum * 10) % 11) % 10);
  }
  return digits.join('');
}

try {
  await mkdir(documentDir);
  await start();
  const password = 'Senha123!';
  const recruiter = expect(await request('/auth/register', { body: {
    email: 'recruiter-integration@test.com', password, full_name: 'Recrutador Integração',
    company_name: 'Empresa Integração', user_type: 'RECRUITER',
  } }), 201);
  const candidate = expect(await request('/auth/register', { body: {
    email: 'candidate-integration@test.com', password, full_name: 'Candidato Integração',
    document_type: 'CPF', document_number: cpf(), user_type: 'CANDIDATE',
  } }), 201);
  const other = expect(await request('/auth/register', { body: {
    email: 'other-integration@test.com', password, full_name: 'Outro Candidato',
    document_type: 'CPF', document_number: cpf(), user_type: 'CANDIDATE',
  } }), 201);
  const mobileLogin = expect(await request('/auth/login', { platform: 'mobile', body: {
    email: 'recruiter-integration@test.com', password,
  } }), 200);
  assert.equal(mobileLogin.user.id, recruiter.user.id);
  assert.equal(mobileLogin.user.user_type, 'RECRUITER');
  expect(await request('/auth/register', { body: {
    email: 'recruiter-integration@test.com', password, full_name: 'Duplicado',
    company_name: 'Outra Empresa', user_type: 'RECRUITER',
  } }), 409);

  expect(await request('/recruiters/profile', { token: recruiter.token, method: 'PUT',
    body: { full_name: 'Nome no site', phone: '11999999999' } }), 200);
  let profile = expect(await request('/recruiters/profile', { token: mobileLogin.token, platform: 'mobile' }), 200);
  assert.equal(profile.recruiter.full_name, 'Nome no site');
  expect(await request('/recruiters/company', { token: mobileLogin.token, platform: 'mobile', method: 'PUT',
    body: { company_name: 'Empresa mobile', company_description: 'Descrição mobile', company_sector: 'Tecnologia', location: 'São Paulo' } }), 200);
  profile = expect(await request('/recruiters/profile', { token: recruiter.token }), 200);
  assert.equal(profile.recruiter.company_description, 'Descrição mobile');
  assert.equal(profile.recruiter.company_name, 'Empresa mobile');
  const image = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000b49444154789c636000020000050001a5f645400000000049454e44ae426082', 'hex');
  const photo = expect(await request('/users/me/avatar', { token: recruiter.token,
    form: form('avatar.png', image, 'image/png', 'avatar') }), 200);
  profile = expect(await request('/recruiters/profile', { token: mobileLogin.token, platform: 'mobile' }), 200);
  assert.ok(profile.recruiter.avatar_url);
  assert.ok(photo.user.avatar_url.endsWith(profile.recruiter.avatar_url));
  expect(await request('/recruiters/profile', { token: candidate.token }), 403);

  const vacancy = expect(await request('/recruiters/vacancies', { token: recruiter.token, body: {
    job_title: 'Vaga de integração', company_name: 'Empresa mobile',
    job_description: 'Descrição de vaga de integração.', location: 'São Paulo',
  } }), 201);
  expect(await request(`/candidates/vacancies/${vacancy.id ?? vacancy.vacancy?.id}/apply`, {
    token: candidate.token, body: {},
  }), 201);
  const conversations = expect(await request('/messages', { token: mobileLogin.token, platform: 'mobile' }), 200);
  const conversation = conversations.conversations.find((item) => item.candidate_id === candidate.user.id);
  assert.ok(conversation);
  assert.deepEqual(conversations.viewer, { id: recruiter.user.id, user_type: 'RECRUITER' });
  const sent = expect(await request('/messages', { token: mobileLogin.token, platform: 'mobile',
    body: { application_id: conversation.application_id, sender_id: candidate.user.id, body: 'Enviado pelo recrutador' } }), 201);
  assert.equal(sent.message.sender_id, recruiter.user.id);
  assert.equal(sent.message.sender_type, 'RECRUITER');
  const reply = expect(await request('/messages', { token: candidate.token,
    body: { application_id: conversation.application_id, sender_id: recruiter.user.id, body: 'Resposta do candidato' } }), 201);
  assert.equal(reply.message.sender_id, candidate.user.id);
  assert.equal(reply.message.sender_type, 'CANDIDATE');
  expect(await request('/messages', { token: other.token,
    body: { application_id: conversation.application_id, body: 'Sem acesso' } }), 403);

  const pdf = Buffer.from('%PDF-1.4\nConteúdo persistente\n%%EOF\n');
  const uploaded = expect(await request('/users/me/documents', { token: candidate.token, platform: 'mobile',
    form: form('curriculo.pdf', pdf, 'application/pdf') }), 201).document;
  assert.equal(uploaded.shared_with_recruiters, false);
  expect(await request('/users/me/documents', { token: candidate.token,
    form: form('disfarce.pdf', Buffer.from('não é PDF'), 'application/pdf') }), 400);
  expect(await request('/users/me/documents', { token: candidate.token,
    form: form('programa.exe', Buffer.from('executável'), 'application/octet-stream') }), 400);
  expect(await request('/users/me/documents', { token: candidate.token,
    form: form('grande.txt', Buffer.alloc(1024 * 1024 + 1, 65), 'text/plain') }), 400);
  const database = new DatabaseSync(dbPath, { readOnly: true });
  const row = database.prepare('SELECT storage_filename FROM user_documents WHERE id = ?').get(uploaded.id);
  database.close();
  assert.ok((await readFile(join(documentDir, row.storage_filename))).equals(pdf));
  expect(await request(`/recruiters/candidates/${candidate.user.id}/documents/${uploaded.id}`, { token: recruiter.token }), 404);
  expect(await request(`/users/me/documents/${uploaded.id}`, { token: candidate.token, method: 'PATCH',
    body: { shared_with_recruiters: true } }), 200);
  expect(await request('/auth/logout', { token: candidate.token, method: 'POST' }), 200);
  const loginAgain = expect(await request('/auth/login', { body: { email: 'candidate-integration@test.com', password } }), 200);
  assert.equal(expect(await request('/users/me/documents', { token: loginAgain.token }), 200).documents[0].id, uploaded.id);
  await stop();
  await start();
  assert.equal(expect(await request('/users/me/documents', { token: loginAgain.token }), 200).documents[0].id, uploaded.id);
  assert.equal(expect(await request(`/recruiters/candidates/${candidate.user.id}`, { token: mobileLogin.token }), 200).documents[0].id, uploaded.id);
  const download = await request(`/recruiters/candidates/${candidate.user.id}/documents/${uploaded.id}`, { token: mobileLogin.token });
  assert.equal(download.status, 200);
  assert.ok(download.bytes.equals(pdf));
  expect(await request(`/users/me/documents/${uploaded.id}`, { token: other.token }), 404);
  const history = expect(await request('/messages', { token: recruiter.token }), 200).messages;
  assert.equal(history.find((item) => item.body === 'Enviado pelo recrutador').sender_id, recruiter.user.id);
  assert.equal(history.find((item) => item.body === 'Resposta do candidato').sender_id, candidate.user.id);

  const replacement = Buffer.from('Currículo atualizado');
  expect(await request(`/users/me/documents/${uploaded.id}`, { token: loginAgain.token, method: 'PUT',
    form: form('invalido.pdf', Buffer.from('não é PDF'), 'application/pdf') }), 400);
  assert.ok((await request(`/recruiters/candidates/${candidate.user.id}/documents/${uploaded.id}`, { token: recruiter.token })).bytes.equals(pdf));
  expect(await request(`/users/me/documents/${uploaded.id}`, { token: other.token, method: 'PUT',
    form: form('outro.txt', replacement, 'text/plain') }), 404);
  const replaced = expect(await request(`/users/me/documents/${uploaded.id}`, { token: loginAgain.token, method: 'PUT',
    form: form('novo.txt', replacement, 'text/plain') }), 200).document;
  assert.equal(replaced.shared_with_recruiters, false);
  expect(await request(`/recruiters/candidates/${candidate.user.id}/documents/${uploaded.id}`, { token: recruiter.token }), 404);
  assert.ok((await request(`/users/me/documents/${uploaded.id}`, { token: loginAgain.token })).bytes.equals(replacement));
  expect(await request('/auth/logout', { token: mobileLogin.token, method: 'POST' }), 200);
  const recruiterAgain = expect(await request('/auth/login', { platform: 'mobile',
    body: { email: 'recruiter-integration@test.com', password } }), 200);
  assert.equal(recruiterAgain.user.id, recruiter.user.id);
  profile = expect(await request('/recruiters/profile', { token: recruiterAgain.token, platform: 'mobile' }), 200);
  assert.equal(profile.recruiter.company_description, 'Descrição mobile');
  assert.ok(profile.recruiter.avatar_url);
  console.log('Integração web/mobile: identidade, permissões, persistência, reinício e substituição passaram.');
} finally {
  await stop();
  await rm(root, { recursive: true, force: true });
}
