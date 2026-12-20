/**
 * Ejercita la recepción de fotografías: la misma configuración de multer que
 * usa routes/contracts.js, sin base de datos y sin sesión.
 *
 * Existe porque multer analiza cuerpos que no son de fiar y su rama 1.x quedó
 * sin soporte con cuatro avisos de disponibilidad. Subir de rama es un cambio
 * de versión y nada más —2.x conserva diskStorage, limits y fileFilter con las
 * mismas firmas—, pero «y nada más» hay que comprobarlo, y volver a
 * comprobarlo en la siguiente subida.
 *
 *   node scripts/probar-subida.mjs
 */
import express from 'express';
import { readFile, unlink } from 'fs/promises';
import { MAX_FILES, MAX_SIZE, getUpload, errorDeSubida, UPLOAD_DIR } from '../lib/photo-upload.js';
import { examinarFoto } from '../lib/photo-integrity.js';

const upload = await getUpload();
const app = express();
const guardados = [];

app.post('/fotos', (req, res) => {
  upload.array('photos', MAX_FILES)(req, res, async (err) => {
    if (err) return res.status(400).json({ error: errorDeSubida(err), code: err.code });
    const fotos = [];
    for (const f of req.files || []) {
      guardados.push(f.path);
      fotos.push(examinarFoto(await readFile(f.path)));
    }
    res.json({ recibidas: fotos.length, campos: req.body, fotos });
  });
});

const server = app.listen(0);
const port = server.address().port;
const base = `http://127.0.0.1:${port}/fotos`;

function jpeg(bytes = 256) {
  return Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(bytes), Buffer.from([0xff, 0xd9])]);
}

let fallos = 0;
function comprobar(nombre, ok, detalle = '') {
  console.log(`${ok ? 'ok   ' : 'FALLA'} ${nombre}${detalle ? ' — ' + detalle : ''}`);
  if (!ok) fallos++;
}

// 1. dos ficheros válidos y un campo de texto
{
  const fd = new FormData();
  fd.append('nota', 'cocina');
  fd.append('photos', new Blob([jpeg()], { type: 'image/jpeg' }), 'a.jpg');
  fd.append('photos', new Blob([jpeg()], { type: 'image/png' }), 'b.png');
  const r = await fetch(base, { method: 'POST', body: fd });
  const b = await r.json();
  comprobar('dos fotos se reciben y se guardan', r.status === 200 && b.recibidas === 2, JSON.stringify(b.recibidas));
  comprobar('los campos de texto llegan', b.campos?.nota === 'cocina', JSON.stringify(b.campos));
  comprobar('el hash sale de los bytes recibidos',
    typeof b.fotos?.[0]?.hash === 'string' && b.fotos[0].hash.length === 64);
  comprobar('se guardan dentro de la carpeta del módulo', guardados.every((p) => p.startsWith(UPLOAD_DIR)));
}

// 2. fileFilter: un tipo no permitido se descarta sin guardar nada
{
  const fd = new FormData();
  fd.append('photos', new Blob([Buffer.from('%PDF-1.7')], { type: 'application/pdf' }), 'x.pdf');
  const r = await fetch(base, { method: 'POST', body: fd });
  const b = await r.json();
  comprobar('un tipo no permitido se descarta', r.status === 200 && b.recibidas === 0, JSON.stringify(b));
}

// 3. límite de tamaño
{
  const fd = new FormData();
  fd.append('photos', new Blob([jpeg(MAX_SIZE + 1024)], { type: 'image/jpeg' }), 'grande.jpg');
  const r = await fetch(base, { method: 'POST', body: fd });
  const b = await r.json();
  comprobar('un fichero por encima del máximo se rechaza',
    r.status === 400 && b.code === 'LIMIT_FILE_SIZE', JSON.stringify(b));
}

// 4. límite de número de ficheros
{
  const fd = new FormData();
  for (let i = 0; i < MAX_FILES + 1; i++) {
    fd.append('photos', new Blob([jpeg()], { type: 'image/jpeg' }), `f${i}.jpg`);
  }
  const r = await fetch(base, { method: 'POST', body: fd });
  const b = await r.json();
  comprobar(`más de ${MAX_FILES} ficheros se rechaza`,
    r.status === 400 && b.code === 'LIMIT_FILE_COUNT', JSON.stringify(b));
}

// 5. un cuerpo multipart truncado se contesta: es la clase de los avisos de 1.x
{
  const cuerpo = '--lim\r\nContent-Disposition: form-data; name="photos"; filename="a.jpg"\r\n'
    + 'Content-Type: image/jpeg\r\n\r\nabc';
  const r = await fetch(base, {
    method: 'POST',
    headers: { 'content-type': 'multipart/form-data; boundary=lim' },
    body: cuerpo
  }).catch((e) => ({ status: 'error de red: ' + e.message }));
  comprobar('un multipart truncado no mata el proceso', r.status === 400 || r.status === 200, String(r.status));
}

for (const p of guardados) await unlink(p).catch(() => {});
server.close();
console.log(fallos === 0 ? '\nTodo bien' : `\n${fallos} fallos`);
process.exit(fallos === 0 ? 0 : 1);
