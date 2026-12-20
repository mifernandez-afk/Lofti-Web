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
 * - La dirección la declara quien sube el archivo, porque es la del inmueble
 *   que va a publicar. El nombre y el RUT no: salen de la cuenta, y el RUT
 *   quedó fijado antes de que existiera documento alguno con el que
 *   compararlo. Un certificado ajeno choca contra los dos.
 * - Que ese RUT sea de verdad el de quien lo escribió. Nadie lo ha
 *   verificado todavía.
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

    const { direccion, comuna } = req.body || {};
    if (!direccion) {
      return res.status(400).json({ error: 'Falta la dirección del inmueble' });
    }

    /* El nombre y el RUT salen de la cuenta, no del formulario. El RUT se
       declaraba aquí y eso vaciaba el cotejo: quien subía el documento podía
       teclear el RUT que el propio documento traía, y entonces la comparación
       solo decía que alguien sabe copiar. Ahora el RUT está en la cuenta
       desde antes, se escribe una vez (POST /api/auth/rut) y no se cambia sin
       soporte, así que el documento tiene que coincidir con lo que la cuenta
       ya decía.

       Sigue sin ser identidad verificada: nadie ha comprobado que ese RUT sea
       el de su dueño. Lo que cambia es el orden, y el orden es lo que hace
       que el cotejo signifique algo. */
    const usuario = await prisma.user.findUnique({
      where: { id: req.userId }, select: { name: true, rut: true }
    });
    if (!usuario) return res.status(401).json({ error: 'No autenticado' });
    if (!usuario.rut) {
      return res.status(409).json({
        error: 'Tu cuenta todavía no tiene un RUT registrado. Añádelo en tu perfil antes de subir el certificado.'
      });
    }
    const cuenta = { nombre: usuario.name, rut: usuario.rut, direccion, comuna };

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
