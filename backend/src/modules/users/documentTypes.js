import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const types = {
  '.pdf': ['application/pdf', (bytes) => bytes.subarray(0, 5).equals(Buffer.from('%PDF-'))],
  '.doc': ['application/msword', (bytes) => bytes.subarray(0, 8).equals(Buffer.from('d0cf11e0a1b11ae1', 'hex'))],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', isZip],
  '.odt': ['application/vnd.oasis.opendocument.text', isZip],
  '.txt': ['text/plain', isText],
  '.jpg': ['image/jpeg', (bytes) => bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))],
  '.jpeg': ['image/jpeg', (bytes) => bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))],
  '.png': ['image/png', (bytes) => bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))],
};

function isZip(bytes) {
  return bytes.length >= 4 && bytes.subarray(0, 4).equals(Buffer.from('504b0304', 'hex'));
}

function isText(bytes) {
  if (bytes.includes(0)) return false;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

export async function validateDocument(file) {
  const type = types[extname(file.originalname).toLowerCase()];
  const bytes = await readFile(file.path);
  if (!type || !bytes.length || !type[1](bytes)) {
    const error = new Error('Arquivo inválido. Use PDF, DOC, DOCX, ODT, TXT, JPG ou PNG com conteúdo correspondente ao formato.');
    error.statusCode = 400;
    throw error;
  }
  return type[0];
}
