import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import zlib from 'zlib';
import fs from 'fs';
import path from 'path';
import { examinarCertificadoCbr, fechaPdf, textoDeFlujos, leerCampos, leerInmueble } from './cbr-documento.js';

/**
 * Las pruebas arman los PDF a mano en vez de guardar un certificado de
 * ejemplo en el repositorio, por dos razones: un certificado del Conservador
 * trae el nombre, el RUT y el domicilio de una persona real, y un archivo de
 * ejemplo tapa justo los casos raros que hay que probar.
 *
 * Lo que no se puede armar a mano es una firma válida: haría falta emitir un
 * certificado X.509 y firmarlo, que es más código del que justifica una
 * prueba. Así que el camino positivo —una firma que valida— se prueba contra
 * un documento de verdad si está puesto en `server/lib/__fixtures__/`, que
 * está fuera del control de versiones; si no está, esa prueba se salta y lo
 * dice. Lo que sí se prueba siempre es lo que importa para la seguridad: que
 * un documento sin firma, con la firma rota o con un resumen que no cuadra
 * NUNCA salga como válido.
 */

/* ------------------------------------------------------------------ *
 * Armado de PDF de prueba
 * ------------------------------------------------------------------ */

/** Un flujo Flate con los operadores de dibujo que lleva el texto. */
function flujoDeTexto(lineas) {
  const ops = lineas.map((l) => `BT /F1 10 Tf 1 0 0 1 50 700 Tm (${l}) Tj ET`).join('\n');
  const z = zlib.deflateSync(Buffer.from(ops, 'latin1'));
  return Buffer.concat([
    Buffer.from(`4 0 obj\n<</Length ${z.length}/Filter/FlateDecode>>\nstream\n`, 'latin1'),
    z,
    Buffer.from('\nendstream\nendobj\n', 'latin1')
  ]);
}

/**
 * Arma un PDF con un diccionario de firma de verdad: el relleno hexadecimal en
 * su sitio y el ByteRange apuntando a los bytes correctos. Si `der` es null,
 * sale un PDF sin firma.
 */
function pdfDePrueba({ lineas = [], productor = 'itext-paulo-155', der = null, fecha = "D:20261029110619-03'00'" } = {}) {
  const cabecera = Buffer.from('%PDF-1.4\n', 'latin1');
  const texto = flujoDeTexto(lineas);
  const meta = Buffer.from(`5 0 obj\n<</Producer (${productor})>>\nendobj\n`, 'latin1');

  if (!der) {
    return Buffer.concat([cabecera, texto, meta, Buffer.from('\n%%EOF\n', 'latin1')]);
  }

  // El relleno es el DER en hexadecimal más ceros, como lo escribe iText.
  const hex = der.toString('hex') + '00'.repeat(32);
  const antes = Buffer.concat([
    cabecera, texto, meta,
    Buffer.from(`6 0 obj\n<</Type/Sig/Filter/Adobe.PPKMS/SubFilter/adbe.pkcs7.sha1/M(${fecha})/ByteRange `, 'latin1')
  ]);

  /* El rango se escribe con ancho fijo para que escribirlo no mueva lo que
     el propio rango mide. */
  const rango = (a, b, c, d) => Buffer.from(`[${a} ${b} ${c} ${d}]`.padEnd(48, ' ') + '/Contents ', 'latin1');
  const hueco = Buffer.from('<' + hex + '>', 'latin1');
  const cola = Buffer.from('>>\nendobj\n%%EOF\n', 'latin1');

  const b = antes.length + rango(0, 0, 0, 0).length;   // el '<' empieza aquí
  const c = b + hueco.length;                          // justo después del '>'
  const d = cola.length;
  return Buffer.concat([antes, rango(0, b, c, d), hueco, cola]);
}

/* ------------------------------------------------------------------ *
 * Codificador DER mínimo, para armar un PKCS#7 de prueba
 * ------------------------------------------------------------------ */

function der(tag, contenido) {
  const c = Buffer.isBuffer(contenido) ? contenido : Buffer.concat(contenido);
  let largo;
  if (c.length < 0x80) largo = Buffer.from([c.length]);
  else {
    const n = [];
    let v = c.length;
    while (v > 0) { n.unshift(v & 0xff); v >>= 8; }
    largo = Buffer.from([0x80 + n.length, ...n]);
  }
  return Buffer.concat([Buffer.from([tag]), largo, c]);
}
const SEQ = (...h) => der(0x30, h);
const SET = (...h) => der(0x31, h);
const CTX0 = (...h) => der(0xa0, h);
const OCTET = (b) => der(0x04, b);
const INT = (n) => der(0x02, Buffer.from([n]));
const NULO = Buffer.from([0x05, 0x00]);
const OID_SIGNED_DATA = Buffer.from('06092a864886f70d010702', 'hex');
const OID_DATA = Buffer.from('06092a864886f70d010701', 'hex');
const OID_SHA1 = Buffer.from('06052b0e03021a', 'hex');

/** Un PKCS#7 SignedData con el resumen que se le pida y sin certificados. */
function pkcs7(resumen) {
  return der(0x30, [
    OID_SIGNED_DATA,
    CTX0(SEQ(
      INT(1),
      SET(SEQ(OID_SHA1, NULO)),
      SEQ(OID_DATA, CTX0(OCTET(resumen)))
    ))
  ]);
}

/* ------------------------------------------------------------------ *
 * Pruebas
 * ------------------------------------------------------------------ */

test('un PDF sin firma se rechaza', () => {
  const buf = pdfDePrueba({ lineas: ['Código de verificación: cpv0000001-1'] });
  const r = examinarCertificadoCbr(buf);
  assert.equal(r.ok, true);
  assert.equal(r.firma.presente, false);
  assert.equal(r.firma.integra, false);
  assert.equal(r.firma.acreditada, false);
  assert.equal(r.veredicto, 'rechazado');
  assert.ok(r.rechazos.some((x) => /no trae ninguna firma/.test(x)));
});

test('un productor de editor de texto queda señalado, venga en UTF-16 o no', () => {
  // Word escribe el productor en UTF-16BE con marca de orden.
  const utf16 = Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from('Microsoft Word', 'utf16le').swap16()]);
  const buf = pdfDePrueba({ productor: utf16.toString('latin1') });
  const r = examinarCertificadoCbr(buf);
  assert.match(r.metadatos.productor, /Microsoft Word/);
  assert.ok(r.señales.some((s) => /editor de texto/.test(s)));
});

test('el resumen firmado tiene que ser el del archivo', () => {
  /* Lo decisivo: si el resumen del PKCS#7 no es el de los bytes del archivo,
     la firma no vale, por más bien formado que venga el bloque. Es lo que
     hace imposible editar un documento firmado y conservar la firma. */
  const buf = pdfDePrueba({ der: pkcs7(crypto.createHash('sha1').update('otra cosa').digest()) });
  const r = examinarCertificadoCbr(buf);
  assert.equal(r.firma.presente, true);
  assert.equal(r.firma.integra, false);
  assert.equal(r.veredicto, 'rechazado');
  assert.match(r.firma.razon, /resumen firmado no corresponde/);
});

test('con el resumen correcto pero sin certificados tampoco vale', () => {
  // Primero se arma para saber qué bytes se firman, y luego se firma de verdad.
  const molde = pdfDePrueba({ der: pkcs7(Buffer.alloc(20)) });
  const m = /\/ByteRange\s*\[(\d+) (\d+) (\d+) (\d+)\]/.exec(molde.toString('latin1'));
  const [, a, b, c, d] = m.map(Number);
  const firmado = Buffer.concat([molde.subarray(a, a + b), molde.subarray(c, c + d)]);
  const resumen = crypto.createHash('sha1').update(firmado).digest();
  const buf = pdfDePrueba({ der: pkcs7(resumen) });

  const r = examinarCertificadoCbr(buf);
  assert.equal(r.firma.integra, false, 'sin certificado no hay con qué verificar nada');
  assert.equal(r.veredicto, 'rechazado');
  assert.match(r.firma.razon, /no trae certificados/);
});

test('una entrada que no es un PDF se rechaza sin reventar', () => {
  assert.equal(examinarCertificadoCbr(Buffer.from('hola')).ok, false);
  assert.equal(examinarCertificadoCbr(Buffer.alloc(0)).ok, false);
  assert.equal(examinarCertificadoCbr(null).ok, false);
  assert.equal(examinarCertificadoCbr(Buffer.from('%PDF-1.4 y nada más')).ok, true);
});

test('un PDF corrupto no lanza', () => {
  const buf = Buffer.concat([
    Buffer.from('%PDF-1.4\n7 0 obj\n<</Length 9999/Filter/FlateDecode>>\nstream\n', 'latin1'),
    crypto.randomBytes(200),
    Buffer.from('\nendstream\n/ByteRange [0 10 99999 10]\n%%EOF', 'latin1')
  ]);
  const r = examinarCertificadoCbr(buf);
  assert.equal(r.ok, true);
  assert.equal(r.firma.integra, false);
});

test('la fecha del diccionario de firma se lee como ISO', () => {
  assert.equal(fechaPdf("D:20261029110619-03'00'"), '2026-10-29T14:06:19.000Z');
  assert.equal(fechaPdf('D:20261029110619Z'), '2026-10-29T11:06:19.000Z');
  assert.equal(fechaPdf('cualquier cosa'), null);
  assert.equal(fechaPdf(null), null);
});

test('los campos se leen aunque el editor parta la línea', () => {
  /* Word reparte una línea entre varios operadores: «cpv1915580» en uno y
     «-1» en el siguiente. Leer solo el primero daba un código a medias, que
     no sirve para consultarle nada al Conservador. */
  const partido = 'Código de verificación: cpv1915580\n-1\nCarátula 26301824\n' +
                  'Rol de avalúo número 1334\n-591';
  const campos = leerCampos(partido);
  assert.equal(campos.codigoVerificacion, 'cpv1915580-1');
  assert.equal(campos.caratula, '26301824');
  assert.equal(campos.rolAvaluo, '1334-591');
});

test('el texto se saca de los operadores Tj y de los arreglos TJ', () => {
  // El cuerpo de la inscripción va letra por letra en un arreglo TJ.
  const ops = 'BT [(O)0.37(l)0.37(m)0.37(o)0.37(s)] TJ ET';
  const z = zlib.deflateSync(Buffer.from(ops, 'latin1'));
  const buf = Buffer.concat([
    Buffer.from('%PDF-1.4\n1 0 obj\n<</Length 1/Filter/FlateDecode>>\nstream\n', 'latin1'),
    z,
    Buffer.from('\nendstream\nendobj\n%%EOF', 'latin1')
  ]);
  assert.match(textoDeFlujos(buf), /Olmos/);
});

test('la inscripción entrega titular, RUT e inmueble', () => {
  const texto = 'Santiago, treinta y uno de agosto del año dos mil veintiséis .- ' +
    'Doña JUANA ANDREA PÉREZ MUÑOZ, C.I. 15.432.876- 9, soltera, de este ' +
    'domicilio , es dueña del inmueble que corresponde a: Departamento número ' +
    'setecientos doce del cuarto piso, del Edificio ubicado en calle Los Olmos ' +
    'número trescientos quince, Comuna de Macul, Región Metropolitana, de ' +
    'acuerdo al plano archivado bajo el número 4910';
  const i = leerInmueble(texto);
  assert.equal(i.titular, 'JUANA ANDREA PÉREZ MUÑOZ');
  // El salto de línea dentro del RUT no debe partirlo.
  assert.equal(i.rut, '15432876-9');
  assert.match(i.inmueble, /calle Los Olmos número trescientos quince/);
});

test('la inscripción de un documento sin firma se marca como sin verificar', () => {
  const buf = pdfDePrueba({
    lineas: ['Doña ROSA ELENA SOTO CARRASCO, C.I. 18.765.432-7, casada, de este domicilio , es dueña del inmueble que corresponde a: calle Los Olmos número trescientos quince, Comuna de Macul, Región Metropolitana']
  });
  const r = examinarCertificadoCbr(buf);
  /* Lo que dice un documento sin firma válida es lo que quiso quien lo editó.
     Se entrega para poder revisar qué cambió, nunca como dato bueno. */
  assert.equal(r.veredicto, 'rechazado');
  assert.equal('inscripcion' in r, false);
  assert.ok(r.inscripcionSinVerificar.titular, 'se lee, pero marcada como sin verificar');
});

/* ------------------------------------------------------------------ *
 * Camino positivo y ataques, con los documentos sintéticos del repositorio
 * ------------------------------------------------------------------ */

const SINTETICOS = path.join(import.meta.dirname, 'pruebas-cbr');
const FIRMADO = path.join(SINTETICOS, 'firmado.pdf');
const AUTOFIRMADO = path.join(SINTETICOS, 'autofirmado.pdf');
const RAIZ = fs.readFileSync(path.join(SINTETICOS, 'raiz-ficticia.pem'), 'utf8');

test('una firma que valida da íntegra, y la cadena solo con la raíz confiada', () => {
  const buf = fs.readFileSync(FIRMADO);

  const sinRaices = examinarCertificadoCbr(buf);
  assert.equal(sinRaices.firma.integra, true, sinRaices.firma.razon || '');
  assert.equal(sinRaices.firma.cubreTodoElArchivo, true);
  /* Sin raíces configuradas no se puede saber quién firmó, así que no se
     acredita nada por más que la firma sea coherente. */
  assert.equal(sinRaices.firma.acreditada, false);
  assert.equal(sinRaices.veredicto, 'indeterminado');

  const conRaiz = examinarCertificadoCbr(buf, { raicesAcreditadas: [RAIZ] });
  assert.equal(conRaiz.firma.acreditada, true);
  assert.equal(conRaiz.firma.cadena.acreditado, true);
  /* Ni siquiera con la cadena verificada el veredicto pasa a aprobado: falta
     confirmar el código en el sitio del Conservador. */
  assert.equal(conRaiz.veredicto, 'indeterminado');
  assert.ok(conRaiz.pendiente.some((p) => /c[óo]digo/i.test(p)));
});

test('cambiar un byte de un documento firmado lo rechaza', () => {
  const buf = Buffer.from(fs.readFileSync(FIRMADO));
  buf[600] = buf[600] ^ 0xff;                 // dentro del rango firmado
  const r = examinarCertificadoCbr(buf, { raicesAcreditadas: [RAIZ] });
  assert.equal(r.veredicto, 'rechazado');
  assert.equal(r.firma.integra, false);
  assert.match(r.firma.razon, /resumen firmado no corresponde/);
});

test('un certificado autofirmado con los datos del firmante real se rechaza', () => {
  /* El ataque que hay que parar: cualquiera emite en dos minutos un
     certificado con el nombre, el cargo, el RUT y el correo @conservador.cl
     del abogado que firma de verdad, y con él firma un documento inventado.
     La firma valida, la integridad es perfecta y el documento es falso. */
  const r = examinarCertificadoCbr(fs.readFileSync(AUTOFIRMADO), { raicesAcreditadas: [RAIZ] });
  assert.equal(r.firma.integra, true, 'la firma valida: ese es justamente el problema');
  assert.match(r.firma.firmante.correo, /@conservador\.cl$/);
  assert.equal(r.firma.autofirmado, true);
  assert.equal(r.veredicto, 'rechazado');
  assert.equal(r.firma.acreditada, false);
  assert.ok(r.rechazos.some((x) => /autofirmado/.test(x)));
});

test('agregar bytes después de firmar rechaza el documento', () => {
  /* Firmar algo inocuo y después pegarle una actualización incremental que
     cambia lo que se ve es el ataque clásico contra los PDF firmados. */
  const buf = Buffer.concat([
    fs.readFileSync(FIRMADO),
    Buffer.from('\n9 0 obj\n<</Type/Catalog>>\nendobj\nstartxref\n0\n%%EOF\n', 'latin1')
  ]);
  const r = examinarCertificadoCbr(buf, { raicesAcreditadas: [RAIZ] });
  assert.equal(r.firma.cubreTodoElArchivo, false);
  assert.equal(r.veredicto, 'rechazado');
  assert.ok(r.rechazos.some((x) => /no cubre todo el archivo/.test(x)));
});

test('la inscripción nunca se entrega como dato verificado', () => {
  for (const archivo of [FIRMADO, AUTOFIRMADO]) {
    const r = examinarCertificadoCbr(fs.readFileSync(archivo), { raicesAcreditadas: [RAIZ] });
    assert.equal('inscripcion' in r, false, 'no debe existir un campo que parezca verificado');
    assert.ok(r.inscripcionSinVerificar, 'pero sí la lectura, marcada como sin verificar');
  }
});

test('una raíz ilegible no acredita nada', () => {
  const r = examinarCertificadoCbr(fs.readFileSync(FIRMADO), { raicesAcreditadas: ['no soy un PEM'] });
  assert.equal(r.firma.integra, true);
  assert.equal(r.firma.acreditada, false);
  assert.match(r.firma.cadena.razon, /se pudo leer/);
});

test('una raíz confiada que no emitió el certificado no cierra la cadena', () => {
  /* El autofirmado no lo emitió la raíz ficticia, así que por mucho que esa
     raíz esté confiada la cadena no puede llegar a ella. */
  const r = examinarCertificadoCbr(fs.readFileSync(AUTOFIRMADO), { raicesAcreditadas: [RAIZ] });
  assert.equal(r.firma.acreditada, false);
  assert.equal(r.firma.cadena.acreditado, false);
});

/* ------------------------------------------------------------------ *
 * Entradas malintencionadas
 * ------------------------------------------------------------------ */

test('una cadena UTF-16 truncada no hace reventar la lectura', () => {
  /* `swap16` lanza con un largo impar, y el archivo lo sube un desconocido. */
  const buf = Buffer.concat([
    Buffer.from('%PDF-1.4\n9 0 obj\n<</Producer (', 'latin1'),
    Buffer.from([0xfe, 0xff, 0x00, 0x4d, 0x00]),
    Buffer.from(')>>\nendobj\n%%EOF', 'latin1')
  ]);
  const r = examinarCertificadoCbr(buf);
  assert.equal(r.ok, true);
});

test('una bomba de descompresión no se descomprime entera', () => {
  const ceros = zlib.deflateSync(Buffer.alloc(8 * 1024 * 1024));
  const partes = [Buffer.from('%PDF-1.4\n', 'latin1')];
  for (let i = 0; i < 40; i++) {
    partes.push(Buffer.from('obj\nstream\n', 'latin1'), ceros, Buffer.from('\nendstream\n', 'latin1'));
  }
  partes.push(Buffer.from('%%EOF', 'latin1'));
  const t0 = Date.now();
  const r = examinarCertificadoCbr(Buffer.concat(partes));
  assert.equal(r.ok, true);
  assert.ok(Date.now() - t0 < 5000, 'no puede quedarse inflando megas de ceros');
});

/* ------------------------------------------------------------------ *
 * Un documento real, si está puesto a mano
 * ------------------------------------------------------------------ */

const REAL = path.join(import.meta.dirname, '__fixtures__', 'cbr-firmado.pdf');

test('un certificado del Conservador de verdad sale íntegro e indeterminado', { skip: !fs.existsSync(REAL) && 'falta server/lib/__fixtures__/cbr-firmado.pdf (fuera del control de versiones)' }, () => {
  const r = examinarCertificadoCbr(fs.readFileSync(REAL));
  assert.equal(r.firma.integra, true, r.firma.razon || '');
  assert.equal(r.firma.cubreTodoElArchivo, true);
  assert.equal(r.firma.autofirmado, false);
  assert.match(r.firma.firmante.correo, /@conservador\.cl$/);
  assert.ok(r.campos.codigoVerificacion, 'tiene que traer código de verificación');
  assert.ok(r.inscripcionSinVerificar.titular, 'y se tiene que poder leer el titular');
  /* Sin las raíces de las acreditadas, un documento auténtico y uno falsificado
     con una CA propia quedan los dos en indeterminado. Eso es exacto, no un
     defecto: el módulo no puede distinguirlos y no finge que sí. */
  assert.equal(r.veredicto, 'indeterminado');
  assert.equal(r.firma.acreditada, false);
});

/* ------------------------------------------------------------------ *
 * Lista blanca de firmantes: el atajo decidido por la dueña
 * ------------------------------------------------------------------ */

test('una huella en la lista acredita ese certificado y nada más', () => {
  const firmado = fs.readFileSync(FIRMADO);
  assert.equal(
    examinarCertificadoCbr(firmado, { raicesAcreditadas: [RAIZ] }).firma.cadena.acreditado,
    true, 'control: con la raíz sí cierra la cadena'
  );

  /* La raíz NO es el firmante: ponerla en la lista no acredita nada, porque
     la lista es de certificados de firmante. */
  const raiz = new crypto.X509Certificate(RAIZ);
  const r = examinarCertificadoCbr(firmado, { firmantesAceptados: [raiz.fingerprint256] });
  assert.equal(r.firma.acreditada, false, 'la lista es de firmantes, no de raíces');
});

test('la lista no deja pasar una copia alterada ni un certificado copiado', () => {
  /* Esto es lo que hace defendible la lista blanca: fija el certificado, no el
     documento ni su código de verificación. */
  const huellaBuena = examinarCertificadoCbr(fs.readFileSync(FIRMADO)).firma.huellaCertificado;
  assert.ok(huellaBuena, 'la huella se tiene que entregar para poder configurarla');

  const conLista = examinarCertificadoCbr(fs.readFileSync(FIRMADO), { firmantesAceptados: [huellaBuena] });
  assert.equal(conLista.firma.acreditada, true);
  assert.equal(conLista.firma.cadena.porLista, true);
  assert.ok(conLista.pendiente.some((p) => /lista blanca/.test(p)), 'tiene que decir que se aceptó por lista');

  // Un byte cambiado: la firma se rompe antes de llegar a la lista.
  const roto = Buffer.from(fs.readFileSync(FIRMADO));
  roto[600] = roto[600] ^ 0xff;
  const rAlterado = examinarCertificadoCbr(roto, { firmantesAceptados: [huellaBuena] });
  assert.equal(rAlterado.veredicto, 'rechazado');
  assert.equal(rAlterado.firma.acreditada, false);

  // El autofirmado copia nombre, cargo y correo, pero no la huella.
  const rAuto = examinarCertificadoCbr(fs.readFileSync(AUTOFIRMADO), { firmantesAceptados: [huellaBuena] });
  assert.equal(rAuto.veredicto, 'rechazado');
  assert.equal(rAuto.firma.acreditada, false);
});

test('la huella se compara sin importar dos puntos ni mayúsculas', () => {
  const huella = examinarCertificadoCbr(fs.readFileSync(FIRMADO)).firma.huellaCertificado;
  for (const forma of [huella, huella.replace(/:/g, ''), huella.toLowerCase(), ' ' + huella + ' ']) {
    assert.equal(
      examinarCertificadoCbr(fs.readFileSync(FIRMADO), { firmantesAceptados: [forma] }).firma.acreditada,
      true, `no reconoció la huella escrita como «${forma.slice(0, 20)}…»`
    );
  }
});

test('la configuración trae una huella de firmante por omisión y ninguna raíz', async () => {
  /* Decisión de la dueña del proyecto: el sello se comprueba con la huella
     del certificado que el propio PDF del Conservador trae incrustado, sin
     descargar nada. Esta prueba existe para que nadie la quite por descuido,
     y para que se note el día que se agreguen las raíces de verdad. */
  process.env.NODE_ENV = process.env.NODE_ENV || 'test';
  const { default: config } = await import('./config.js');

  assert.equal(config.cbr.firmantesAceptados.length, 1);
  assert.match(config.cbr.firmantesAceptados[0], /^[0-9A-F]{64}$/, 'huella SHA-256 sin dos puntos y en mayúsculas');
  assert.equal(config.cbr.raicesAcreditadas.length, 0, 'todavía no hay raíces acreditadas: ese es el pendiente');

  /* Un documento sintético no lleva ese certificado, así que la huella por
     omisión no lo acredita. La lista es de un certificado, no un interruptor. */
  const r = examinarCertificadoCbr(fs.readFileSync(FIRMADO), config.cbr);
  assert.equal(r.firma.acreditada, false);
});
