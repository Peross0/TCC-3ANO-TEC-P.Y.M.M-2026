import multer from 'multer';
import { env } from '../config/env.js';
import { mkdirSync } from 'node:fs';
import { extname } from 'node:path';
import { randomUUID } from 'node:crypto';

// Ensure upload directory exists
mkdirSync(env.UPLOAD_DIR, { recursive: true });
mkdirSync(env.DOCUMENT_UPLOAD_DIR, { recursive: true });

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    const error = new Error('Tipo de arquivo não permitido. Use JPG, PNG ou WebP');
    error.statusCode = 400;
    cb(error, false);
  }
};

function createImageUpload(prefix) {
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, env.UPLOAD_DIR);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = extname(file.originalname).toLowerCase();
      cb(null, `${prefix}-${uniqueSuffix}${ext}`);
    },
  });

  return multer({
    storage,
    fileFilter,
    limits: {
      fileSize: env.MAX_AVATAR_MB * 1024 * 1024,
    },
  });
}

export const upload = createImageUpload('avatar');
export const uploadCompanyLogo = createImageUpload('company');

export const uploadDocument = multer({
  defParamCharset: 'utf8',
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, env.DOCUMENT_UPLOAD_DIR),
    filename: (_req, _file, cb) => cb(null, randomUUID()),
  }),
  limits: {
    fileSize: env.MAX_DOCUMENT_MB * 1024 * 1024,
  },
});