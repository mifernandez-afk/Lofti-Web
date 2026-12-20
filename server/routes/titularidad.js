/**
 * Cotejo de titularidad: el dueño sube su copia de inscripción con vigencia
 * del Conservador y el servidor decide si acredita que el titular del
 * inmueble es él.
 *
 * Hasta aquí `cbr-documento.js` y `cotejo-identidad.js` existían con sus
 * pruebas y no los llamaba nadie: ninguna ruta, ninguna pantalla. Esta ruta es
 * el primer sitio desde el que se ejecutan de verdad.
 *
 * El documento NO se guarda. Se lee en memoria, se cotejan sus campos y se
 * descarta al terminar la petición. Un certificado del Conservador trae el RUT
 * y el domicilio de una persona concreta: conservarlo sin necesidad es
 * acumular datos personales que después hay que custodiar, notificar y borrar.
 * Lo que queda es el veredicto, no el papel.
 *
 * Lo que esta ruta NO hace, y conviene tener presente al leer un «aprobado»:
 * - No comprueba el código de verificación en el sitio del Conservador. Esa es
 *   la consulta que cierra el asunto y no la hace este código.
 * - No prueba que siga siendo el dueño hoy. Certifica el registro a la fecha
 *   que el documento declara.
 * - El RUT y la dirección los declara quien sube el archivo. Lo que no se
 *   declara es el nombre: ese sale de la cuenta. Un documento ajeno con el
 *   RUT y la dirección copiados choca contra el nombre del titular de la
 *   sesión, que quien sube no eligió al momento de subir.
 */
import { Router } from 'express';
import { requireOwner } from '../middleware/auth.js';
import prisma from '../lib/prisma.js';
import { examinarCertificadoCbr } from '../lib/cbr-documento.js';
import { evaluarTitularidad } from '../lib/cotejo-identidad.js';
import config from '../lib/config.js';

const router = Router();

/* 10 MB: las copias con vigencia del Conservador rondan los 200 KB, y el
   margen cubre un escaneo pesado sin dejar la puerta abierta. En memoria y no
   en disco, porque el archivo se descarta en cuanto se lee. */
const LIMITE_BYTES = 10 * 1024 * 1024;

let subir;
/* multer se importa tarde, como en photo-upload.js: la dependencia puede no
   estar instalada en un entorno que solo corra las pruebas. */
async function receptor() {
  if (subir) return subir;
  const multer = (await import('multer')).default;
  subir = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: LIMITE_BYTES, files: 1 },
    fileFilter: (req, file, cb) => {
      if (file.mimetype !== 'application/pdf') {
        return cb(new Error('El certificado tiene que ser un PDF'));
      }
      cb(null, true);
    }
  }).single('certificado');
  return subir;
}

router.post('/', requireOwner, async (req, res) => {
  let recibir;
  try {
    recibir = await receptor();
  } catch (e) {
    return res.status(503).json({ error: 'La recepción de archivos no está disponible' });
  }

  /* Todo el cuerpo va en try/catch. multer invoca este callback fuera de la
     cadena de express, así que una excepción aquí no llega al manejador de
     errores: sube como rechazo no capturado y tumba el proceso. Pasó en la
     primera prueba, con un `req.user` que no existe. */
  recibir(req, res, async (err) => {
   try {
    if (err) {
      const msg = err.code === 'LIMIT_FILE_SIZE'
        ? 'El archivo pasa de 10 MB'
        : (err.message || 'No se pudo leer el archivo');
      return res.status(400).json({ error: msg });
    }
    if (!req.file || !req.file.buffer || !req.file.buffer.length) {
      return res.status(400).json({ error: 'Falta el certificado' });
    }

    const { rut, direccion, comuna } = req.body || {};
    if (!rut || !direccion) {
      return res.status(400).json({ error: 'Falta el RUT o la dirección del inmueble' });
    }

    /* El nombre sale de la cuenta, no del formulario: es el único de los tres
       campos que quien sube el archivo no escribe en ese momento. `requireAuth`
       deja `req.userId` y los roles, no el nombre, así que se consulta. */
    const usuario = await prisma.user.findUnique({
      where: { id: req.userId }, select: { name: true }
    });
    if (!usuario) return res.status(401).json({ error: 'No autenticado' });
    const cuenta = { nombre: usuario.name, rut, direccion, comuna };

    let examen;
    try {
      examen = examinarCertificadoCbr(req.file.buffer, {
        raicesAcreditadas: config.cbr.raicesAcreditadas,
        firmantesAceptados: config.cbr.firmantesAceptados
      });
    } catch (e) {
      /* Un PDF corrupto o inesperado no es un fallo del servidor. No se
         registra el mensaje: puede arrastrar fragmentos del documento. */
      return res.status(422).json({ veredicto: 'rechazado', razon: 'no se pudo leer el documento' });
    }

    const fallo = evaluarTitularidad(examen, cuenta, {
      subidoEn: Date.now(),
      diasDeAntiguedad: config.cbr.diasDeAntiguedad
    });

    /* Se devuelve el veredicto y sus razones, nunca el texto del documento ni
       los datos que se leyeron de él. Quien sube ya los tiene; cualquier otro
       no debería recibirlos de vuelta. */
    res.json({
      veredicto: fallo.veredicto,
      razon: fallo.razon,
      rut: fallo.rut && { coincide: fallo.rut.coincide, razon: fallo.rut.razon },
      nombre: fallo.nombre && { coincide: fallo.nombre.coincide, razon: fallo.nombre.razon },
      direccion: fallo.direccion && { coincide: fallo.direccion.coincide, razon: fallo.direccion.razon },
      fechas: fallo.fechas,
      pendiente: fallo.pendiente
    });
   } catch (e) {
     console.error('Cotejo de titularidad:', e.message);
     if (!res.headersSent) res.status(500).json({ error: 'Error interno' });
   }
  });
});

export default router;
