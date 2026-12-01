import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';

let transporter = null;

export function isMailConfigured() {
  return Boolean(env.SMTP_HOST && env.ADMIN_NOTIFICATION_EMAIL);
}

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }
  return transporter;
}

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

export const CATEGORY_LABELS = {
  SUGGESTION: 'Sugestão',
  CRITICISM: 'Crítica',
  PROBLEM: 'Problema',
  PRAISE: 'Elogio',
  OTHER: 'Outro',
};

export async function sendNewFeedbackEmail(feedback) {
  const typeLabel = feedback.user_type === 'RECRUITER' ? 'Empresa' : 'Candidato';
  const when = new Date(feedback.created_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  const preview = feedback.message.length > 300 ? `${feedback.message.slice(0, 300)}…` : feedback.message;
  const panel = env.ADMIN_PANEL_URL ? `\nPainel: ${env.ADMIN_PANEL_URL}` : '';
  const category = CATEGORY_LABELS[feedback.category] || feedback.category;

  const text = [
    'Um novo feedback foi recebido no Conecta Fácil.',
    '',
    `Enviado por: ${feedback.user_name}`,
    `Tipo de usuário: ${typeLabel}`,
    `Categoria: ${category}`,
    `Assunto: ${feedback.subject}`,
    `Data e horário: ${when}`,
    '',
    'Prévia:',
    preview,
    '',
    `Consulte a mensagem completa no painel administrativo (Gerenciar Feedbacks).${panel}`,
  ].join('\n');

  const html = `<div style="font-family:Arial,sans-serif;color:#1E1D25;max-width:560px">
    <h2 style="color:#5A7FFF">Novo feedback recebido</h2>
    <p><b>Enviado por:</b> ${escapeHtml(feedback.user_name)}<br>
    <b>Tipo de usuário:</b> ${typeLabel}<br>
    <b>Categoria:</b> ${escapeHtml(category)}<br>
    <b>Assunto:</b> ${escapeHtml(feedback.subject)}<br>
    <b>Data e horário:</b> ${escapeHtml(when)}</p>
    <blockquote style="border-left:3px solid #38B6F5;margin:0;padding-left:12px;white-space:pre-wrap">${escapeHtml(preview)}</blockquote>
    <p>Consulte a mensagem completa no painel administrativo (Gerenciar Feedbacks).${env.ADMIN_PANEL_URL ? ` <a href="${escapeHtml(env.ADMIN_PANEL_URL)}">Abrir painel</a>` : ''}</p>
  </div>`;

  await getTransporter().sendMail({
    from: env.MAIL_FROM || env.SMTP_USER || env.ADMIN_NOTIFICATION_EMAIL,
    to: env.ADMIN_NOTIFICATION_EMAIL,
    subject: 'Novo feedback recebido — Conecta Fácil',
    text,
    html,
  });
}
