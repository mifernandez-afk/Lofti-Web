/**
 * Recepción de fotografías: carpeta, límites y multer.
 *
 * Estaba dentro de `routes/uploads.js`. Se sacó aquí cuando el registro del
 * estado del inmueble necesitó recibir fotografías con las mismas reglas:
 * dos copias de los límites habrían terminado separándose.
 */

import crypto from 'crypto';
import { existsSync, mkdirSync } from 'fs';
import { join, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = import.meta.dirname || resolve(fileURLToPath(import.meta.url), '..');

export const UPLOAD_DIR = join(__dirname, '..', 'uploads', 'photos');
export const MAX_SIZE = 5 * 1024 * 1024;
export const MAX_FILES = 10;
export const ALLOWED_MIME = /^image\/(jpeg|png|gif|webp|avif)$/;
export const SAFE_NAME = /^[\w.-]+$/;

const MIME_EXT = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif',
  'image/webp': '.webp', 'image/avif': '.avif'
};

if (!existsSync(UPLOAD_DIR)) mkdirSync(UPLOAD_DIR, { recursive: true });

// multer se importa tarde: la dependencia puede no estar instalada.
let upload;
export async function getUpload() {
  if (upload) return upload;
  const multer = (await import('multer')).default;
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = MIME_EXT[file.mimetype] || '.jpg';
      cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
    }
  });
  upload = multer({
    storage,
    limits: { fileSize: MAX_SIZE, files: MAX_FILES },
    fileFilter: (_req, file, cb) => { cb(null, ALLOWED_MIME.test(file.mimetype)); }
  });
  return upload;
}

/** Mensaje en castellano para los errores que devuelve multer. */
export function errorDeSubida(err) {
  if (err.code === 'LIMIT_FILE_SIZE') return 'Archivo muy grande (máx 5 MB)';
  if (err.code === 'LIMIT_FILE_COUNT') return `Máximo ${MAX_FILES} fotos por solicitud`;
  return 'Error al subir archivo';
}
