import { Router } from 'express';
import { createReadStream } from 'fs';
import { extname, join } from 'path';
import { requireAuth } from '../middleware/auth.js';
import prisma from '../lib/prisma.js';
import { puede } from '../lib/partes.js';
import { UPLOAD_DIR, SAFE_NAME } from '../lib/photo-upload.js';

const router = Router();

/* Aquí había un POST /photos que escribía en disco sin cuota ni limpieza:
   10 archivos de 5 MB por petición, 100 peticiones por minuto y nadie que
   borrara nada. Y lo escrito era inalcanzable, porque el GET de abajo exige
   una fila ConditionPhoto y solo la crea
   POST /api/contracts/:id/condition-photos, que sí comprueba fase, estado del
   contrato y parte. Ninguna página lo llamaba. Se va. */

/* Estas fotografías son el estado del inmueble a la entrada y a la salida:
   interiores, desperfectos, lo que luego se discute al devolver la garantía.
   Se servían sin autenticación y sin comprobar nada.

   El nombre lo genera el servidor con crypto.randomBytes, así que no se
   adivina, pero una dirección secreta no es un control de acceso: viaja en el
   Referer, queda en registros de proxy y sobrevive a cualquier captura de
   pantalla compartida. Ahora hace falta sesión y ser parte del contrato al
   que la fotografía pertenece.

   Un archivo sin fila en ConditionPhoto no se sirve: no hay a quién
   atribuirlo. El cliente nunca pide esa dirección antes de crear la fila. */
router.get('/photos/:filename', requireAuth, async (req, res) => {
  const { filename } = req.params;
  if (!SAFE_NAME.test(filename)) return res.status(400).end();
  const filePath = join(UPLOAD_DIR, filename);
  if (!filePath.startsWith(UPLOAD_DIR)) return res.status(400).end();

  const foto = await prisma.conditionPhoto.findUnique({
    where: { filename },
    include: { contract: true }
  });
  /* 404 y no 403: quien no es parte no tiene por qué saber si existe. */
  if (!foto || !foto.contract) return res.status(404).end();
  if (!(await puede(foto.contract, req.userId, 'canViewContract'))) {
    return res.status(404).end();
  }

  var EXT_TYPE = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif' };
  var ext = extname(filename).toLowerCase();
  res.set('Content-Type', EXT_TYPE[ext] || 'application/octet-stream');
  res.set('X-Content-Type-Options', 'nosniff');
  const stream = createReadStream(filePath);
  stream.on('error', () => res.status(404).end());
  stream.pipe(res);
});

export default router;
