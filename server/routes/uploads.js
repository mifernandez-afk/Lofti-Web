import { Router } from 'express';
import crypto from 'crypto';
import { existsSync, mkdirSync, createReadStream } from 'fs';
import { extname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const __dirname = import.meta.dirname || resolve(fileURLToPath(import.meta.url), '..');
const UPLOAD_DIR = join(__dirname, '..', 'uploads', 'photos');
const MAX_SIZE = 5 * 1024 * 1024;
const MAX_FILES = 10;
const ALLOWED_MIME = /^image\/(jpeg|png|gif|webp|avif)$/;
const SAFE_NAME = /^[\w.-]+$/;

if (!existsSync(UPLOAD_DIR)) mkdirSync(UPLOAD_DIR, { recursive: true });

// Lazy multer import — dependency must be installed: npm install multer
let upload;
async function getUpload() {
  if (upload) return upload;
  const multer = (await import('multer')).default;
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      var MIME_EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif', 'image/webp': '.webp', 'image/avif': '.avif' };
      var ext = MIME_EXT[file.mimetype] || '.jpg';
      cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
    }
  });
  upload = multer({
    storage,
    limits: { fileSize: MAX_SIZE, files: MAX_FILES },
    fileFilter: (_req, file, cb) => {
      cb(null, ALLOWED_MIME.test(file.mimetype));
    }
  });
  return upload;
}

router.post('/photos', requireAuth, async (req, res) => {
  try {
    const m = await getUpload();
    m.array('photos', MAX_FILES)(req, res, (err) => {
      if (err) {
        const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Archivo muy grande (máx 5 MB)'
          : err.code === 'LIMIT_FILE_COUNT' ? 'Máximo 10 fotos por solicitud'
          : 'Error al subir archivo';
        return res.status(400).json({ error: msg });
      }
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: 'No se recibieron fotos' });
      }
      const result = req.files.map(f => ({
        id: f.filename.replace(/\.[^.]+$/, ''),
        filename: f.filename,
        url: `/api/uploads/photos/${f.filename}`
      }));
      res.status(201).json(result);
    });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: 'Error interno' });
  }
});

router.get('/photos/:filename', (req, res) => {
  const { filename } = req.params;
  if (!SAFE_NAME.test(filename)) return res.status(400).end();
  const filePath = join(UPLOAD_DIR, filename);
  if (!filePath.startsWith(UPLOAD_DIR)) return res.status(400).end();
  var EXT_TYPE = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif' };
  var ext = extname(filename).toLowerCase();
  res.set('Content-Type', EXT_TYPE[ext] || 'application/octet-stream');
  res.set('X-Content-Type-Options', 'nosniff');
  const stream = createReadStream(filePath);
  stream.on('error', () => res.status(404).end());
  stream.pipe(res);
});

export default router;
