import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import { leerExif, fechaExif, examinarFoto } from './photo-integrity.js';

/**
 * Arma un JPEG mínimo con un APP1/EXIF de verdad. Probar el lector contra
 * bytes construidos a mano es la única forma de saber que lee lo que dice:
 * una imagen de ejemplo guardada en el repositorio tapa los casos raros.
 *
 * tags: { ifd0: {tag: texto}, exif: {tag: texto}, gps: bool }
 */
function jpegConExif({ ifd0 = {}, exif = {}, gps = false } = {}) {
  const ascii = [];           // cadenas que no caben en la entrada
  const colaBase = [];        // se resuelve después de saber el tamaño

  const entrada = (tag, tipo, cuenta, valor) => {
    const b = Buffer.alloc(12);
    b.writeUInt16LE(tag, 0);
    b.writeUInt16LE(tipo, 2);
    b.writeUInt32LE(cuenta, 4);
    valor.copy(b, 8);
    return b;
  };

  const texto = (tag, s, destino) => {
    const bytes = Buffer.from(s + '\0', 'latin1');
    const v = Buffer.alloc(4);
    if (bytes.length <= 4) {
      bytes.copy(v);
      destino.push({ tag, tipo: 2, cuenta: bytes.length, v, cola: null });
    } else {
      destino.push({ tag, tipo: 2, cuenta: bytes.length, v: null, cola: bytes });
    }
  };

  const e0 = [];
  const eExif = [];
  for (const [t, s] of Object.entries(ifd0)) texto(Number(t), s, e0);
  for (const [t, s] of Object.entries(exif)) texto(Number(t), s, eExif);

  const nExif = eExif.length;
  const hayExifIfd = nExif > 0;
  const n0 = e0.length + (hayExifIfd ? 1 : 0) + (gps ? 1 : 0);

  // Disposición: IFD0 | IFD Exif | IFD GPS | cadenas
  const tamIfd0 = 2 + n0 * 12 + 4;
  const offIfd0 = 8;
  const offExif = offIfd0 + tamIfd0;
  const tamExif = hayExifIfd ? 2 + nExif * 12 + 4 : 0;
  const offGps = offExif + tamExif;
  const tamGps = gps ? 2 + 0 * 12 + 4 : 0;
  let offCola = offGps + tamGps;

  const partes = [];
  const escribirIfd = (entradas, offPropio, extras) => {
    const buf = [];
    const total = entradas.length + extras.length;
    const cab = Buffer.alloc(2);
    cab.writeUInt16LE(total, 0);
    buf.push(cab);
    const todas = [];
    for (const x of entradas) todas.push(x);
    for (const x of extras) todas.push(x);
    todas.sort((a, b) => a.tag - b.tag);
    for (const x of todas) {
      let v = x.v;
      if (!v) {
        v = Buffer.alloc(4);
        v.writeUInt32LE(offCola, 0);
        colaBase.push(x.cola);
        offCola += x.cola.length;
      }
      buf.push(entrada(x.tag, x.tipo, x.cuenta, v));
    }
    const fin = Buffer.alloc(4); // sin IFD siguiente
    buf.push(fin);
    return Buffer.concat(buf);
  };

  const extras0 = [];
  if (hayExifIfd) {
    const v = Buffer.alloc(4);
    v.writeUInt32LE(offExif, 0);
    extras0.push({ tag: 0x8769, tipo: 4, cuenta: 1, v, cola: null });
  }
  if (gps) {
    const v = Buffer.alloc(4);
    v.writeUInt32LE(offGps, 0);
    extras0.push({ tag: 0x8825, tipo: 4, cuenta: 1, v, cola: null });
  }

  partes.push(escribirIfd(e0, offIfd0, extras0));
  if (hayExifIfd) partes.push(escribirIfd(eExif, offExif, []));
  if (gps) {
    const vacio = Buffer.alloc(6); // cuenta 0 + puntero siguiente
    partes.push(vacio);
  }
  for (const c of colaBase) partes.push(c);

  const cabTiff = Buffer.alloc(8);
  cabTiff.write('II', 0, 'latin1');
  cabTiff.writeUInt16LE(42, 2);
  cabTiff.writeUInt32LE(offIfd0, 4);

  const tiff = Buffer.concat([cabTiff, ...partes]);
  const exifCab = Buffer.from('Exif\0\0', 'latin1');
  const largo = 2 + exifCab.length + tiff.length;
  const app1 = Buffer.alloc(4);
  app1[0] = 0xff; app1[1] = 0xe1;
  app1.writeUInt16BE(largo, 2);

  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    app1, exifCab, tiff,
    Buffer.from([0xff, 0xd9])
  ]);
}

const MAKE = 0x010f, MODEL = 0x0110, SOFTWARE = 0x0131, ORIGINAL = 0x9003;

test('lee marca, modelo y fecha de captura de un JPEG con EXIF', () => {
  const buf = jpegConExif({
    ifd0: { [MAKE]: 'Apple', [MODEL]: 'iPhone 13' },
    exif: { [ORIGINAL]: '2026:12:09 10:30:00' }
  });
  const x = leerExif(buf);
  assert.equal(x.make, 'Apple');
  assert.equal(x.model, 'iPhone 13');
  assert.equal(x.dateTimeOriginal, '2026:12:09 10:30:00');
  assert.equal(x.hasGps, false);
});

test('detecta el puntero GPS sin leer las coordenadas', () => {
  const buf = jpegConExif({ ifd0: { [MAKE]: 'Apple' }, gps: true });
  assert.equal(leerExif(buf).hasGps, true);
});

test('una foto sin EXIF se marca como tal', () => {
  const liso = Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(64), Buffer.from([0xff, 0xd9])]);
  const r = examinarFoto(liso);
  assert.ok(r.senales.includes('sin-exif'));
});

test('la etiqueta Software se señala: la dejan los editores', () => {
  const buf = jpegConExif({
    ifd0: { [MAKE]: 'Canon', [SOFTWARE]: 'Adobe Photoshop 25.0' },
    exif: { [ORIGINAL]: '2026:12:09 10:30:00' }
  });
  const r = examinarFoto(buf, new Date(2026, 11, 9, 12, 0, 0));
  assert.ok(r.senales.includes('software-de-edicion'));
  assert.equal(r.exif.software, 'Adobe Photoshop 25.0');
});

test('una captura reciente no levanta señales de fecha', () => {
  const buf = jpegConExif({
    ifd0: { [MAKE]: 'Samsung', [MODEL]: 'SM-G991B' },
    exif: { [ORIGINAL]: '2026:12:09 10:00:00' }
  });
  const r = examinarFoto(buf, new Date(2026, 11, 9, 12, 0, 0));
  assert.deepEqual(r.senales, []);
});

test('una captura de hace una semana se marca como lejana', () => {
  const buf = jpegConExif({
    ifd0: { [MAKE]: 'Samsung' },
    exif: { [ORIGINAL]: '2026:12:01 10:00:00' }
  });
  const r = examinarFoto(buf, new Date(2026, 11, 9, 12, 0, 0));
  assert.ok(r.senales.includes('fecha-de-captura-lejana'));
});

test('una fecha de captura en el futuro se marca', () => {
  const buf = jpegConExif({
    ifd0: { [MAKE]: 'Samsung' },
    exif: { [ORIGINAL]: '2027:01:01 10:00:00' }
  });
  const r = examinarFoto(buf, new Date(2026, 11, 9, 12, 0, 0));
  assert.ok(r.senales.includes('fecha-de-captura-futura'));
});

test('el hash es el SHA-256 de los bytes recibidos', () => {
  const buf = Buffer.from('cualquier cosa');
  const r = examinarFoto(buf);
  assert.equal(r.hash, crypto.createHash('sha256').update(buf).digest('hex'));
  assert.equal(r.bytes, buf.length);
});

test('la hora de recepción la pone el servidor, no la foto', () => {
  const ahora = new Date(2026, 11, 9, 12, 0, 0);
  const r = examinarFoto(Buffer.alloc(8), ahora);
  assert.equal(r.recibidaEn, ahora.toISOString());
});

test('entrada mal formada no lanza', () => {
  const casos = [
    Buffer.alloc(0),
    Buffer.from([0xff]),
    Buffer.from([0xff, 0xd8]),
    Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff]),            // largo imposible
    Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x08, 0x45, 0x78]), // APP1 truncado
    Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10]), Buffer.from('Exif\0\0ZZ', 'latin1')]),
    crypto.randomBytes(512)
  ];
  for (const c of casos) {
    assert.doesNotThrow(() => leerExif(c));
    assert.doesNotThrow(() => examinarFoto(c));
  }
});

test('un puntero EXIF que apunta fuera del buffer no rompe nada', () => {
  const buf = jpegConExif({ ifd0: { [MAKE]: 'Apple' }, exif: { [ORIGINAL]: '2026:12:09 10:30:00' } });
  // Romper el desplazamiento del IFD0 a propósito.
  buf.writeUInt32LE(0x7fffffff, 2 + 2 + 2 + 6 + 4);
  assert.doesNotThrow(() => leerExif(buf));
});

test('fechaExif entiende el formato EXIF y rechaza el resto', () => {
  assert.equal(fechaExif('2026:12:09 10:30:00').getFullYear(), 2026);
  assert.equal(fechaExif('2026-12-09'), null);
  assert.equal(fechaExif(''), null);
  assert.equal(fechaExif(null), null);
});

/**
 * Un JPEG cuyo IFD0 trae `entradas` punteros a un IFD, todos al mismo sitio.
 * El ayudante de arriba no puede construir esto: emite como mucho un puntero
 * Exif y uno GPS, así que ninguna prueba podía repetir un puntero ni hacer que
 * dos apuntaran al mismo IFD, que es exactamente la forma que se desbocaba.
 */
function jpegConIfdQueSeApuntaASiMismo(entradas) {
  const OFF_IFD0 = 8;
  const tiff = Buffer.alloc(OFF_IFD0 + 2 + entradas * 12 + 4);
  tiff.write('II', 0, 'latin1');
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(OFF_IFD0, 4);
  tiff.writeUInt16LE(entradas, OFF_IFD0);
  for (let i = 0; i < entradas; i++) {
    const e = OFF_IFD0 + 2 + i * 12;
    tiff.writeUInt16LE(0x8769, e);       // EXIF_IFD
    tiff.writeUInt16LE(4, e + 2);        // LONG
    tiff.writeUInt32LE(1, e + 4);
    tiff.writeUInt32LE(OFF_IFD0, e + 8); // se apunta a sí mismo
  }
  const cabecera = Buffer.from('Exif\0\0', 'latin1');
  const app1 = Buffer.alloc(4);
  app1.writeUInt16BE(0xffe1, 0);
  app1.writeUInt16BE(2 + cabecera.length + tiff.length, 2);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app1, cabecera, tiff, Buffer.from([0xff, 0xd9])]);
}

test('un IFD que se apunta a sí mismo no desboca el analizador', () => {
  /* 512 entradas apuntando al IFD que las contiene daban 512 + 512² + 512³ =
     134.480.384 vueltas sobre unos 6 KB de fichero, con el único hilo del
     proceso bloqueado mientras tanto. El presupuesto lo corta. */
  const buf = jpegConIfdQueSeApuntaASiMismo(512);
  assert.ok(buf.length < 8 * 1024, `el fichero pesa ${buf.length} bytes`);
  const t0 = Date.now();
  assert.doesNotThrow(() => leerExif(buf));
  const ms = Date.now() - t0;
  assert.ok(ms < 1000, `leerExif tardó ${ms} ms: el presupuesto no está acotando`);
});

test('el presupuesto no estorba a un EXIF normal', () => {
  const buf = jpegConExif({
    ifd0: { [MAKE]: 'Apple', [MODEL]: 'iPhone 13', [SOFTWARE]: 'iOS 18.2' },
    exif: { [ORIGINAL]: '2026:12:09 10:30:00' },
    gps: true
  });
  const x = leerExif(buf);
  assert.equal(x.make, 'Apple');
  assert.equal(x.model, 'iPhone 13');
  assert.equal(x.software, 'iOS 18.2');
  assert.equal(x.dateTimeOriginal, '2026:12:09 10:30:00');
  assert.equal(x.hasGps, true);
});
