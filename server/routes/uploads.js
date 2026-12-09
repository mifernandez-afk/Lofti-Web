import { Router } from 'express';
import { createReadStream } from 'fs';
import { extname, join } from 'path';
import { requireAuth } from '../middleware/auth.js';
import { UPLOAD_DIR, MAX_FILES, SAFE_NAME, getUpload, errorDeSubida } from '../lib/photo-upload.js';

const router = Router();

router.post('/photos', requireAuth, async (req, res) => {
  try {
    const m = await getUpload();
    m.array('photos', MAX_FILES)(req, res, (err) => {
      if (err) return res.status(400).json({ error: errorDeSubida(err) });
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
