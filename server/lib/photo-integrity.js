/**
 * Integridad de las fotografías del estado del inmueble.
 *
 * Qué garantiza y qué no, porque la diferencia importa:
 *
 * - El hash y la hora de recepción SÍ son prueba. Los calcula el servidor
 *   sobre los bytes que recibió, y a partir de ahí cualquiera puede demostrar
 *   que una fotografía es la misma que se subió ese día, o que no lo es.
 * - El EXIF NO es prueba. Lo escribe la cámara y cualquiera puede editarlo con
 *   herramientas gratuitas. Sirve como señal: una fotografía recién tomada con
 *   un teléfono trae marca, modelo y fecha de captura, y una editada suele
 *   traer además una etiqueta `Software`. Que falten no demuestra fraude, y
 *   que estén no demuestra honestidad.
 *
 * Por eso este módulo no emite un veredicto. Devuelve el hash, la hora del
 * servidor, lo que diga el EXIF y una lista de señales. Quién decide qué hacer
 * con ellas es el flujo de negocio, y en última instancia las dos partes.
 */

import crypto from 'crypto';

/** Más allá de esto, la fecha de captura y la de subida no se parecen. */
const DESFASE_MAX_HORAS = 72;

const TAG = {
  MAKE: 0x010f,
  MODEL: 0x0110,
  SOFTWARE: 0x0131,
  DATETIME: 0x0132,
  EXIF_IFD: 0x8769,
  GPS_IFD: 0x8825,
  DATETIME_ORIGINAL: 0x9003
};

/**
 * Lee las etiquetas EXIF que nos interesan de un JPEG.
 *
 * Entrada no confiable: cualquier campo puede estar mal formado o mentir sobre
 * su propio tamaño. Todo va acotado y nada lanza; si algo no calza, el campo
 * queda en null y se sigue.
 */
export function leerExif(buf) {
  const vacio = { make: null, model: null, software: null, dateTimeOriginal: null, hasGps: false };
  if (!Buffer.isBuffer(buf) || buf.length < 4) return vacio;
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return vacio; // no es JPEG

  // Buscar el segmento APP1 con la cabecera "Exif\0\0".
  let p = 2;
  let tiff = -1;
  while (p + 4 <= buf.length) {
    if (buf[p] !== 0xff) break;
    const marcador = buf[p + 1];
    if (marcador === 0xd8 || marcador === 0x01 || (marcador >= 0xd0 && marcador <= 0xd7)) { p += 2; continue; }
    if (marcador === 0xda || marcador === 0xd9) break; // empiezan los datos de imagen
    const largo = buf.readUInt16BE(p + 2);
    if (largo < 2 || p + 2 + largo > buf.length) break;
    if (marcador === 0xe1 && largo >= 8 && buf.toString('latin1', p + 4, p + 10) === 'Exif\0\0') {
      tiff = p + 10;
      break;
    }
    p += 2 + largo;
  }
  if (tiff < 0 || tiff + 8 > buf.length) return vacio;

  const orden = buf.toString('latin1', tiff, tiff + 2);
  if (orden !== 'II' && orden !== 'MM') return vacio;
  const le = orden === 'II';
  const u16 = (o) => (o + 2 <= buf.length ? (le ? buf.readUInt16LE(o) : buf.readUInt16BE(o)) : 0);
  const u32 = (o) => (o + 4 <= buf.length ? (le ? buf.readUInt32LE(o) : buf.readUInt32BE(o)) : 0);

  if (u16(tiff + 2) !== 42) return vacio;

  const out = { ...vacio };

  /* Presupuesto total de entradas, compartido por todos los IFD.

     La profundidad por sí sola no acotaba nada: 512 entradas que apunten al
     IFD que las contiene dan 512 + 512² + 512³ = 134.480.384 vueltas sobre los
     mismos 6 KB de fichero, y el proceso tiene un solo hilo. Recordar los
     desplazamientos ya visitados tampoco basta, porque 512 IFD hijos distintos
     de 14 bytes caben igual de bien en unos pocos kilobytes. Un presupuesto
     acota el trabajo pase lo que pase con la profundidad, la anchura o los
     alias, y un EXIF de verdad baja a Exif y a GPS y nada más. */
  let presupuesto = 2048;

  const leerIfd = (desplazamiento, profundidad) => {
    if (profundidad > 2) return; // IFD0 -> Exif -> GPS basta; corta cualquier ciclo
    const base = tiff + desplazamiento;
    if (desplazamiento <= 0 || base + 2 > buf.length) return;
    const n = u16(base);
    if (n <= 0 || n > 512) return; // un IFD sano no trae cientos de entradas
    if (base + 2 + n * 12 > buf.length) return;

    for (let i = 0; i < n; i++) {
      if (--presupuesto < 0) return;
      const e = base + 2 + i * 12;
      const etiqueta = u16(e);
      const tipo = u16(e + 2);
      const cuenta = u32(e + 4);

      if (etiqueta === TAG.EXIF_IFD && tipo === 4) { leerIfd(u32(e + 8), profundidad + 1); continue; }
      if (etiqueta === TAG.GPS_IFD && tipo === 4) { out.hasGps = true; continue; }

      if (tipo !== 2) continue; // de aquí en adelante solo nos interesan cadenas
      if (cuenta <= 0 || cuenta > 1024) continue;
      // Hasta cuatro bytes caben en la propia entrada; más, y es un puntero.
      const desde = cuenta <= 4 ? e + 8 : tiff + u32(e + 8);
      if (desde < 0 || desde + cuenta > buf.length) continue;
      const texto = buf.toString('latin1', desde, desde + cuenta).replace(/\0.*$/, '').trim();
      if (!texto) continue;

      if (etiqueta === TAG.MAKE) out.make = texto;
      else if (etiqueta === TAG.MODEL) out.model = texto;
      else if (etiqueta === TAG.SOFTWARE) out.software = texto;
      else if (etiqueta === TAG.DATETIME_ORIGINAL) out.dateTimeOriginal = texto;
      else if (etiqueta === TAG.DATETIME && !out.dateTimeOriginal) out.dateTimeOriginal = texto;
    }
  };

  leerIfd(u32(tiff + 4), 0);
  return out;
}

/** El EXIF usa "AAAA:MM:DD HH:MM:SS", que `new Date()` no entiende. */
export function fechaExif(texto) {
  if (typeof texto !== 'string') return null;
  const m = texto.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6]));
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Hash, hora del servidor, EXIF y señales de una fotografía recibida.
 *
 * `ahora` se inyecta para poder probar el desfase sin depender del reloj.
 */
export function examinarFoto(buf, ahora = new Date()) {
  const bytes = Buffer.isBuffer(buf) ? buf.length : 0;
  const hash = crypto.createHash('sha256').update(Buffer.isBuffer(buf) ? buf : Buffer.alloc(0)).digest('hex');
  const exif = leerExif(buf);
  const senales = [];

  const capturada = fechaExif(exif.dateTimeOriginal);

  if (!exif.make && !exif.model && !capturada) {
    senales.push('sin-exif');
  } else {
    if (!capturada) senales.push('sin-fecha-de-captura');
    if (!exif.make && !exif.model) senales.push('sin-camara-declarada');
  }
  if (exif.software) senales.push('software-de-edicion');

  if (capturada) {
    const horas = (ahora.getTime() - capturada.getTime()) / 3600000;
    if (horas < -1) senales.push('fecha-de-captura-futura');
    else if (horas > DESFASE_MAX_HORAS) senales.push('fecha-de-captura-lejana');
  }

  return {
    hash,
    bytes,
    recibidaEn: ahora.toISOString(),
    exif,
    senales
  };
}

export const _test = { DESFASE_MAX_HORAS };
