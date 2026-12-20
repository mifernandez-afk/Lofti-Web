/**
 * Verificación de un certificado del Conservador de Bienes Raíces.
 *
 * Qué prueba y qué no, porque de eso depende para qué sirve:
 *
 * - La firma SÍ es prueba de integridad, y nada más que de integridad. El
 *   Conservador de Santiago emite sus copias con una firma PKCS#7 incrustada
 *   (`adbe.pkcs7.sha1`) que cubre todos los bytes del archivo. Si valida, los
 *   bytes son los que estaban cuando se firmó: cambiar una letra, reimprimirlo
 *   desde Word o recomprimirlo la rompe sin excepción.
 * - La firma NO prueba QUIÉN firmó. Es la confusión que cuesta caro: una firma
 *   válida solo dice que quien tenga la llave privada del certificado
 *   incrustado firmó estos bytes, y el certificado lo trae el propio
 *   documento. Cualquiera emite uno en dos minutos con el nombre, el RUT, el
 *   cargo y el correo @conservador.cl del abogado que firma de verdad. Ese
 *   documento pasa todas las comprobaciones de integridad. Lo que distingue al
 *   verdadero es la cadena de certificación, y para construirla hacen falta
 *   los certificados raíz de las entidades acreditadas ante el Ministerio de
 *   Economía. Van en `raicesAcreditadas`; con la lista vacía —como viene—
 *   `firma.acreditada` es false para todo documento.
 * - La firma NO prueba que el certificado siga vigente hoy. La copia con
 *   vigencia certifica el estado del registro al día que dice, no al de la
 *   consulta. Un documento legítimo de hace ocho meses puede describir a un
 *   dueño que ya vendió.
 * - La revocación NO se consulta. Un certificado revocado antes de la firma se
 *   ve igual que uno vigente sin preguntarle a la entidad (OCSP o CRL).
 * - La fecha de firma NO está sellada por un tercero. Viene del campo `/M` del
 *   diccionario de firma. Está dentro del rango firmado, así que nadie puede
 *   cambiarla sin romper la firma, pero la declara el propio firmante: no hay
 *   token de sellado de tiempo (RFC 3161) en estos documentos.
 * - Los metadatos (`/Producer`, `/Creator`) NO son prueba de nada. Se editan
 *   con cualquier herramienta. Que digan «Microsoft Word» en un documento del
 *   Conservador es una señal fuerte de reimpresión, pero una señal.
 *
 * De ahí la regla que gobierna este módulo: PUEDE PROBAR QUE UN DOCUMENTO ES
 * FALSO, NO PUEDE PROBAR QUE SEA AUTÉNTICO. `veredicto` solo toma dos valores,
 * `rechazado` e `indeterminado`, y nunca uno que signifique aprobado. La
 * confirmación que cierra el asunto es el código de verificación consultado en
 * el sitio del propio Conservador, donde está 90 días desde la emisión, y eso
 * no lo hace este módulo.
 *
 * Entrada no confiable: el PDF lo sube un desconocido. Todo va acotado, nada
 * lanza por un archivo mal formado y ningún recorrido depende de que el
 * archivo diga la verdad sobre su propio tamaño.
 */

import crypto from 'crypto';
import zlib from 'zlib';

/** Más allá de esto no es un certificado del Conservador, es otra cosa. */
const MAX_BYTES = 20 * 1024 * 1024;

/** Tope del total descomprimido al leer el texto, contra bombas de zip. */
const MAX_INFLADO = 16 * 1024 * 1024;

/** Productores que delatan que el archivo pasó por un editor de texto. */
const PRODUCTORES_DE_EDITOR = [
  /microsoft.{0,4}\s*word/i,
  /libreoffice/i,
  /openoffice/i,
  /google\s*docs/i,
  /pages/i,
  /writer/i
];

/**
 * Correo del firmante que corresponde al Conservador de Santiago. Se compara
 * por dominio, no por persona: los abogados que firman rotan.
 */
const DOMINIO_CONSERVADOR = 'conservador.cl';

/* ------------------------------------------------------------------ *
 * Lector DER mínimo
 *
 * Solo lo justo para recorrer un PKCS#7. No valida la gramática completa de
 * ASN.1; recorre TLV y se detiene en cuanto un largo no cabe en el buffer.
 * ------------------------------------------------------------------ */

/** Lee un TLV en la posición p. Devuelve null si no cabe. */
function tlv(buf, p) {
  if (p + 2 > buf.length) return null;
  const tag = buf[p];
  let q = p + 1;
  let largo = buf[q++];
  if (largo === 0x80) return null;            // indefinido: no aparece en DER
  if (largo > 0x80) {
    const n = largo - 0x80;
    if (n > 4 || q + n > buf.length) return null;
    largo = 0;
    for (let i = 0; i < n; i++) largo = largo * 256 + buf[q++];
  }
  if (largo < 0 || q + largo > buf.length) return null;
  return { tag, cabecera: p, inicio: q, largo, fin: q + largo };
}

/** Los TLV hijos de un TLV construido. */
function hijos(buf, t) {
  const out = [];
  let p = t.inicio;
  while (p < t.fin) {
    const h = tlv(buf, p);
    if (!h || h.fin > t.fin) break;
    out.push(h);
    p = h.fin;
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * Estructura del PDF
 * ------------------------------------------------------------------ */

/**
 * Lee el diccionario de firma: el rango firmado, el relleno con el PKCS#7 y
 * la fecha declarada. Sin firma, devuelve `{ firmado: false }`.
 */
function leerDiccionarioDeFirma(buf) {
  const txt = buf.toString('latin1');
  const rangos = [...txt.matchAll(/\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g)];
  if (!rangos.length) return { firmado: false, firmas: 0 };
  const mRango = rangos[0];

  const [a, b, c, d] = mRango.slice(1).map(Number);
  if (a !== 0 || b <= 0 || c <= a + b || d <= 0 || c + d > buf.length) {
    return { firmado: true, firmas: rangos.length, rangoCoherente: false, a, b, c, d };
  }

  // El hueco entre los dos tramos lleva el PKCS#7 en hexadecimal, con relleno.
  const hueco = buf.toString('latin1', a + b, c).trim();
  const mHex = /^<([0-9A-Fa-f]*)>$/.exec(hueco);
  let der = null;
  if (mHex) {
    // El relleno son ceros al final; Buffer.from los convierte igual, y el
    // lector DER corta en el largo declarado, así que no hay que recortarlos.
    const hex = mHex[1].length % 2 ? mHex[1].slice(0, -1) : mHex[1];
    der = Buffer.from(hex, 'hex');
  }

  const subFilter = (/\/SubFilter\s*\/([A-Za-z0-9.#]+)/.exec(txt) || [])[1] || null;
  const fecha = (/\/M\s*\(\s*(D:[^)]{8,30})\)/.exec(txt) || [])[1] || null;

  return {
    firmado: true,
    firmas: rangos.length,
    rangoCoherente: true,
    a, b, c, d,
    cubreTodoElArchivo: c + d === buf.length,
    firmado_bytes: Buffer.concat([buf.subarray(a, a + b), buf.subarray(c, c + d)]),
    der,
    subFilter,
    fechaDeclarada: fechaPdf(fecha)
  };
}

/** `D:20261029110619-03'00'` a ISO 8601. Devuelve null si no calza. */
function fechaPdf(s) {
  if (!s) return null;
  const m = /^D:(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?(\d{2})?(?:([+-Z])(\d{2})'?(\d{2})?)?/.exec(s);
  if (!m) return null;
  const [, Y, M, D, h = '00', mi = '00', se = '00', signo, zh = '00', zm = '00'] = m;
  const huso = !signo || signo === 'Z' ? 'Z' : `${signo}${zh}:${zm}`;
  const iso = `${Y}-${M}-${D}T${h}:${mi}:${se}${huso}`;
  const t = new Date(iso);
  return Number.isNaN(t.getTime()) ? null : t.toISOString();
}

/**
 * Una cadena de PDF a texto. Puede venir en latin-1 o en UTF-16BE con marca
 * de orden: Word escribe la segunda, y leerla como latin-1 dejaba
 * «þÿ\0M\0i\0c...», donde ninguna búsqueda de «Word» encuentra nada.
 */
function cadenaPdf(crudo) {
  const b = Buffer.from(crudo, 'latin1');
  /* `swap16` lanza si el largo es impar, y un archivo subido por un
     desconocido puede traer una cadena UTF-16 truncada a propósito. Se recorta
     el byte suelto en vez de reventar. */
  const cuerpo = (desde) => {
    const c = b.subarray(desde);
    return c.length % 2 ? c.subarray(0, c.length - 1) : c;
  };
  if (b.length >= 4 && b[0] === 0xfe && b[1] === 0xff) {
    return Buffer.from(cuerpo(2)).swap16().toString('utf16le');
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xfe) return cuerpo(2).toString('utf16le');
  return b.toString('latin1');
}

/** Lee `/Producer` y `/Creator` de los metadatos del documento. */
function leerMetadatos(buf) {
  const txt = buf.toString('latin1');
  const campo = (nombre) => {
    const m = new RegExp(`/${nombre}\\s*\\(((?:[^()\\\\]|\\\\.)*)\\)`).exec(txt);
    return m ? cadenaPdf(m[1].replace(/\\([()\\])/g, '$1')) : null;
  };
  return { productor: campo('Producer'), creador: campo('Creator') };
}

/**
 * Inflaa los flujos del PDF y devuelve el texto literal de los operadores de
 * dibujo. Sirve para los campos de la primera página, que el Conservador
 * dibuja con fuente Type1/WinAnsi: el código de verificación, la carátula y la
 * inscripción. NO sirve para el cuerpo de la inscripción, que va en una fuente
 * incrustada sin `/ToUnicode` y cuyos bytes son identificadores de glifo.
 */
function textoDeFlujos(buf) {
  const partes = [];
  let i = 0;
  let vueltas = 0;
  /* Tope sobre el total descomprimido, no solo sobre cada flujo: quinientos
     flujos de cuatro megas cada uno son dos gigas de trabajo con un archivo
     subido de 300 KB. Un certificado del Conservador no pasa del medio mega
     de texto. */
  let inflado = 0;
  while ((i = buf.indexOf('stream', i)) !== -1 && vueltas++ < 500 && inflado < MAX_INFLADO) {
    let s = i + 6;
    if (buf[s] === 0x0d) s++;
    if (buf[s] === 0x0a) s++;
    const fin = buf.indexOf('endstream', s);
    if (fin === -1) break;
    try {
      const inf = zlib.inflateSync(buf.subarray(s, fin), {
        maxOutputLength: Math.min(4 * 1024 * 1024, MAX_INFLADO - inflado)
      });
      inflado += inf.length;
      const t = inf.toString('latin1');
      if (t.includes('Tj') || t.includes('TJ')) {
        for (const m of t.matchAll(/\(((?:[^()\\]|\\.)*)\)\s*Tj/g)) {
          partes.push(m[1].replace(/\\([()\\])/g, '$1'));
        }
        /* Word y otros editores reparten la línea en un arreglo con los
           ajustes de espaciado entremedio: [(Cód)-2(igo)]TJ. Sin esto no se
           lee ni el código de verificación de un documento reimpreso. */
        for (const m of t.matchAll(/\[((?:[^\[\]\\]|\\.)*)\]\s*TJ/g)) {
          let linea = '';
          for (const p of m[1].matchAll(/\(((?:[^()\\]|\\.)*)\)/g)) {
            linea += p[1].replace(/\\([()\\])/g, '$1');
          }
          if (linea) partes.push(linea);
        }
      }
    } catch { /* no es Flate o viene corrupto: se ignora */ }
    i = fin + 9;
  }
  return partes.join('\n');
}

/**
 * Los identificadores que permiten consultar el documento en el Conservador.
 *
 * Los patrones toleran espacios dentro del valor porque un editor de texto
 * reparte una línea entre varios operadores de dibujo: `cpv1915580` queda en
 * uno y `-1` en el siguiente. Exigir el guion pegado leía el código a medias,
 * y un código a medias no sirve para consultar nada. El guion sí se exige,
 * así que el patrón no se come la palabra que viene después.
 */
const MESES = {
  enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5,
  julio: 6, agosto: 7, septiembre: 8, setiembre: 8, octubre: 9, noviembre: 10, diciembre: 11
};

/**
 * «29 de octubre de 2026» a una fecha ISO, en hora de Chile.
 *
 * Se fija al mediodía UTC y no a medianoche: el documento da el día, no la
 * hora, y con medianoche un desfase de tres horas movía la fecha un día
 * entero al convertir, que en un cálculo de vencimiento es un error real.
 */
function fechaEnPalabras(frase) {
  const m = /(\d{1,2})\s+de\s+([a-záéíóúñ]+)\s+(?:de\s+|del\s+)?(\d{4})/i.exec(String(frase || ''));
  if (!m) return null;
  const mes = MESES[m[2].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')];
  if (mes === undefined) return null;
  const dia = Number(m[1]);
  if (dia < 1 || dia > 31) return null;
  const d = new Date(Date.UTC(Number(m[3]), mes, dia, 12, 0, 0));
  if (d.getUTCDate() !== dia || d.getUTCMonth() !== mes) return null;   // 31 de febrero
  return d.toISOString();
}

function leerCampos(texto) {
  const plano = texto.replace(/\s+/g, ' ');
  const uno = (re) => {
    const m = re.exec(plano);
    return m ? m[1].replace(/\s+/g, '') : null;
  };
  const inscripcion = /fojas\s+(\d+)\s+n[úu]mero\s+(\d+)[\s\S]{0,80}?a[ñn]o\s+(\d{4})/i.exec(plano);
  return {
    codigoVerificacion: uno(/C[óo]digo\s+de\s+[Vv]erificaci[óo]n\s*:\s*([A-Za-z0-9]+(?:\s*-\s*[A-Za-z0-9]+)*)/),
    caratula: uno(/Car[áa]tula\s+(\d+)/),
    fojas: inscripcion ? inscripcion[1] : null,
    numero: inscripcion ? inscripcion[2] : null,
    anio: inscripcion ? inscripcion[3] : null,
    rolAvaluo: uno(/Rol\s+de\s+aval[úu]o\s+n[úu]mero\s+(\d+(?:\s*-\s*\d+)*)/i),

    /* «Santiago, 29 de octubre de 2026.», el día que el Conservador emitió la
       copia. Es desde aquí que corren los 90 días de verificación en línea. */
    fechaEmision: fechaEnPalabras(
      (/Santiago\s*,\s*(\d{1,2}\s+de\s+[a-záéíóúñ]+\s+(?:de\s+)?\d{4})/i.exec(plano) || [])[1]
    ),

    /* «se encuentra vigente al día 27 de octubre de 2026». El estado del
       registro se certifica a ESTE día, no al de la emisión ni al de hoy. */
    vigenteAlDia: fechaEnPalabras(
      (/vigente\s+al\s+d[ií]a\s+(\d{1,2}\s+de\s+[a-záéíóúñ]+\s+(?:de\s+)?\d{4})/i.exec(plano) || [])[1]
    ),

    /* «estará disponible por 90 días contados desde la fecha de su emisión».
       El plazo lo declara el propio documento; no se da por supuesto. */
    diasDeVerificacion: (() => {
      const m = /disponible\s+por\s+(\d{1,3})\s+d[ií]as/i.exec(plano);
      return m ? Number(m[1]) : null;
    })()
  };
}

/**
 * Lee a quién nombra la inscripción como dueño y de qué inmueble habla.
 *
 * La inscripción es prosa, no un formulario: no hay campos, hay una frase. Lo
 * que se lee de aquí vale solo si la firma validó, porque en un documento sin
 * firma válida esta frase dice lo que quiso quien la editó.
 */
function leerInmueble(texto) {
  const plano = texto.replace(/\s+/g, ' ');

  const titular = /\bDo[ñn]?a?\s+([A-ZÁÉÍÓÚÑÜ][A-ZÁÉÍÓÚÑÜ\s]{5,79}?)\s*,?\s*C\.?\s*I\.?\s*([\d.\s]{7,14}-\s*[\dkK])/.exec(plano);

  /* Desde «corresponde a:» hasta donde la inscripción deja de describir el
     inmueble y empieza a describir el terreno o el título. */
  const inmueble = /corresponde\s+a\s*:\s*([\s\S]{10,400}?)(?:,\s*de\s+acuerdo\s+al|\bRegi[óo]n\s+Metropolitana|;\s*y\s+due)/i.exec(plano);

  return {
    titular: titular ? titular[1].replace(/\s+/g, ' ').trim() : null,
    rut: titular ? titular[2].replace(/[\s.]/g, '') : null,
    inmueble: inmueble ? inmueble[1].replace(/\s+/g, ' ').trim() : null
  };
}

/* ------------------------------------------------------------------ *
 * Verificación criptográfica
 * ------------------------------------------------------------------ */

/**
 * Verifica el PKCS#7 contra los bytes firmados.
 *
 * El `adbe.pkcs7.sha1` del Conservador no lleva atributos firmados: el
 * contenido encapsulado es el SHA-1 del rango de bytes, y la firma RSA va
 * sobre ese contenido. Así que hay dos comprobaciones encadenadas, y las dos
 * tienen que pasar:
 *
 *   1. SHA-1 de los bytes firmados == contenido encapsulado.
 *   2. La firma RSA sobre el contenido encapsulado valida con la llave
 *      pública de alguno de los certificados que trae el propio PKCS#7.
 *
 * El firmante es aquel certificado cuya llave valida la firma. Eso es más
 * sólido que casar emisor y número de serie: si una llave valida, esa llave
 * firmó.
 */
function verificarPkcs7(der, bytesFirmados) {
  const no = (razon) => ({ integra: false, razon, firmante: null, emisor: null, certs: [], cert: null });
  if (!der || der.length < 32) return no('el documento no trae el bloque de firma');

  const raiz = tlv(der, 0);
  if (!raiz) return no('el bloque de firma no es DER válido');
  const nivel1 = hijos(der, raiz);
  const contenido = nivel1.find((h) => h.tag === 0xa0);
  if (!contenido) return no('el PKCS#7 no trae SignedData');
  const signedData = hijos(der, contenido)[0];
  if (!signedData) return no('el SignedData viene vacío');

  const campos = hijos(der, signedData);
  // version, digestAlgorithms, encapContentInfo, [0] certs, [1] crls, signerInfos
  const encap = campos.find((h) => h.tag === 0x30 && hijos(der, h).some((x) => x.tag === 0x06));
  if (!encap) return no('el SignedData no trae contenido encapsulado');
  const envoltorio = hijos(der, encap).find((h) => h.tag === 0xa0);
  const eContent = envoltorio ? hijos(der, envoltorio)[0] : null;
  if (!eContent || eContent.tag !== 0x04) {
    return no('el contenido encapsulado no es un OCTET STRING');
  }
  const contenidoFirmado = der.subarray(eContent.inicio, eContent.fin);

  /* 1. El digest declarado tiene que ser el de los bytes del archivo.
     El algoritmo se lee del OID que declara el SignerInfo, no se adivina por
     el largo del resumen: veinte bytes también los produce algún otro
     algoritmo, y dar por hecho SHA-1 era suponer en vez de leer. */
  const infoPrevia = hijos(der, campos.filter((h) => h.tag === 0x31).pop() || { inicio: 0, fin: 0 })[0];
  const algo = algoritmoDeResumen(der, infoPrevia) ||
               (contenidoFirmado.length === 32 ? 'sha256' : 'sha1');
  if (crypto.createHash(algo).digest().length !== contenidoFirmado.length) {
    return no('el resumen firmado no tiene el largo del algoritmo declarado');
  }
  const calculado = crypto.createHash(algo).update(bytesFirmados).digest();
  if (!calculado.equals(contenidoFirmado)) {
    return no('el resumen firmado no corresponde al contenido del archivo');
  }

  // 2. Alguno de los certificados incrustados tiene que validar la firma.
  const bolsaCerts = campos.find((h) => h.tag === 0xa0);
  const certs = bolsaCerts
    ? hijos(der, bolsaCerts)
        .filter((h) => h.tag === 0x30)
        .map((h) => {
          try { return new crypto.X509Certificate(der.subarray(h.cabecera, h.fin)); }
          catch { return null; }
        })
        .filter(Boolean)
    : [];
  if (!certs.length) return no('el PKCS#7 no trae certificados');

  /* El último SET, no el primero: `digestAlgorithms` también es un SET y va
     antes. Buscar «el SET» devolvía los algoritmos y la firma no aparecía. */
  const signerInfos = campos.filter((h) => h.tag === 0x31).pop();
  const info = signerInfos ? hijos(der, signerInfos)[0] : null;
  if (!info) return no('el PKCS#7 no trae SignerInfo');
  const partesInfo = hijos(der, info);
  if (partesInfo.some((h) => h.tag === 0xa0)) {
    // Con atributos firmados la firma va sobre ellos, no sobre el contenido.
    // Estos documentos no los traen; si aparecen, no se finge que se validó.
    return no('la firma trae atributos firmados y este verificador no los cubre');
  }
  const firma = partesInfo.filter((h) => h.tag === 0x04).pop();
  if (!firma) return no('el SignerInfo no trae la firma');
  const bytesFirma = der.subarray(firma.inicio, firma.fin);

  for (const cert of certs) {
    let ok = false;
    try {
      ok = crypto.createVerify(algo).update(contenidoFirmado).verify(cert.publicKey, bytesFirma);
    } catch { ok = false; }
    if (!ok) continue;
    return {
      integra: true,
      razon: null,
      algoritmo: algo,
      firmante: datosDeCertificado(cert),
      emisor: campoDn(cert.issuer, 'CN') || cert.issuer,
      emisorRut: campoDn(cert.issuer, 'serialNumber'),
      certValidoDesde: new Date(cert.validFrom).toISOString(),
      certValidoHasta: new Date(cert.validTo).toISOString(),
      autofirmado: cert.subject === cert.issuer,
      certs,
      cert
    };
  }
  return no('la firma no valida con ninguno de los certificados del documento');
}

/** El algoritmo de resumen que declara el SignerInfo, por su OID. */
function algoritmoDeResumen(der, info) {
  if (!info) return null;
  const OIDS = {
    '2b0e03021a': 'sha1',
    '608648016503040201': 'sha256',
    '608648016503040202': 'sha384',
    '608648016503040203': 'sha512'
  };
  for (const h of hijos(der, info)) {
    if (h.tag !== 0x30) continue;
    const oid = hijos(der, h).find((x) => x.tag === 0x06);
    if (!oid) continue;
    const nombre = OIDS[der.subarray(oid.inicio, oid.fin).toString('hex')];
    if (nombre) return nombre;                 // el primero es digestAlgorithm
  }
  return null;
}

/**
 * Construye la cadena desde el firmante hasta una raíz de confianza.
 *
 * Esto es lo que de verdad distingue a un certificado del Conservador de uno
 * que cualquiera emite en dos minutos con `openssl req -x509`. Sin raíces
 * configuradas no hay nada que comprobar, y entonces la respuesta es «no se
 * pudo», nunca «está bien».
 *
 * `raices` son certificados en PEM de las entidades acreditadas ante el
 * Ministerio de Economía. No vienen con el módulo: hay que obtenerlos de la
 * propia entidad y ponerlos en la configuración del servidor. Mientras la
 * lista esté vacía, ningún documento puede darse por acreditado.
 */
function verificarCadena(cert, certs, raices, cuando, firmantesAceptados = []) {
  /* Atajo explícito, decidido por la dueña del proyecto: un certificado de
     firmante cuya huella está en la lista se da por bueno sin recorrer la
     cadena. NO es verificación, es una lista blanca, y conviene tener claro
     qué cubre y qué no:
     - Cubre: cualquier documento firmado con ESE certificado. Una copia
       alterada no pasa, porque la firma se rompe antes de llegar aquí, y un
       certificado distinto con los mismos datos copiados tiene otra huella.
     - No cubre: un certificado nuevo del mismo firmante, ni otro abogado del
       Conservador, ni nada después de que ese certificado venza. Tampoco dice
       que la entidad emisora esté acreditada, ni consulta revocación: si ese
       certificado se revoca mañana, la lista lo sigue aceptando.
     Es un parche con fecha de caducidad. Lo que corresponde es la raíz de la
     entidad acreditada, y entonces esta lista sobra. */
  const huella = cert.fingerprint256.replace(/:/g, '').toUpperCase();
  const aceptadas = firmantesAceptados.map((h) => String(h).replace(/[:\s]/g, '').toUpperCase());
  if (aceptadas.includes(huella)) {
    if (cuando && (cuando < Date.parse(cert.validFrom) || cuando > Date.parse(cert.validTo))) {
      return { acreditado: false, razon: 'el certificado de la lista no estaba vigente a la fecha de firma', largo: 0, porLista: true };
    }
    return { acreditado: true, razon: null, largo: 0, porLista: true };
  }

  if (!raices || !raices.length) {
    return { acreditado: false, razon: 'no hay raíces acreditadas configuradas', largo: 0 };
  }

  const confianza = [];
  for (const pem of raices) {
    try { confianza.push(new crypto.X509Certificate(pem)); } catch { /* PEM inválido */ }
  }
  if (!confianza.length) {
    return { acreditado: false, razon: 'ninguna de las raíces configuradas se pudo leer', largo: 0 };
  }

  const huellasDeConfianza = new Set(confianza.map((c) => c.fingerprint256));
  const candidatos = certs.concat(confianza);

  let actual = cert;
  const vistos = new Set();
  for (let paso = 0; paso < 8; paso++) {
    if (huellasDeConfianza.has(actual.fingerprint256)) {
      return { acreditado: true, razon: null, largo: paso };
    }
    if (vistos.has(actual.fingerprint256)) {
      return { acreditado: false, razon: 'la cadena se cierra sobre sí misma', largo: paso };
    }
    vistos.add(actual.fingerprint256);

    if (actual.subject === actual.issuer) {
      return { acreditado: false, razon: 'la cadena termina en un certificado autofirmado que no es una raíz acreditada', largo: paso };
    }

    /* Lo que prueba la emisión es la firma: `actual.verify(c.publicKey)` no se
       puede falsear sin la llave privada del emisor. `checkIssued` solo sirve
       para elegir al candidato, y ni siquiera siempre: devuelve false en
       certificados que no traen las extensiones de identificador de clave,
       aunque el emisor sí los haya emitido. Exigirlo rechazaba cadenas
       legítimas. */
    const emisor = candidatos.find((c) => {
      if (c.fingerprint256 === actual.fingerprint256) return false;
      let candidato = false;
      try { candidato = c.subject === actual.issuer || c.checkIssued(actual); } catch { candidato = false; }
      if (!candidato) return false;
      try { return actual.verify(c.publicKey); } catch { return false; }
    });
    if (!emisor) {
      return { acreditado: false, razon: 'falta el certificado del emisor para seguir la cadena', largo: paso };
    }
    /* Cada eslabón tenía que estar vigente cuando se firmó, no hoy: un
       certificado que ya venció no invalida lo que firmó estando vigente. */
    if (cuando && (cuando < Date.parse(emisor.validFrom) || cuando > Date.parse(emisor.validTo))) {
      return { acreditado: false, razon: 'un certificado de la cadena no estaba vigente a la fecha de firma', largo: paso };
    }
    actual = emisor;
  }
  return { acreditado: false, razon: 'la cadena es más larga de lo razonable', largo: 8 };
}

/** Un campo del nombre distinguido («CN=...»), tolerante al formato. */
function campoDn(dn, clave) {
  if (!dn) return null;
  const m = new RegExp(`(?:^|[,\\n])\\s*${clave}=([^,\\n]+)`, 'i').exec(dn);
  return m ? m[1].trim() : null;
}

function datosDeCertificado(cert) {
  return {
    nombre: campoDn(cert.subject, 'CN'),
    rut: campoDn(cert.subject, 'serialNumber'),
    correo: (campoDn(cert.subject, 'emailAddress') || cert.emailAddress || '').toLowerCase() || null,
    cargo: campoDn(cert.subject, 'title')
  };
}

/* ------------------------------------------------------------------ *
 * Entrada pública
 * ------------------------------------------------------------------ */

/**
 * Examina un certificado del Conservador.
 *
 * ESTE MÓDULO PUEDE PROBAR QUE UN DOCUMENTO ES FALSO. NO PUEDE PROBAR QUE SEA
 * AUTÉNTICO. Los dos veredictos que emite son `rechazado` e `indeterminado`,
 * y la diferencia importa:
 *
 * - `rechazado` es concluyente. No hay firma, o la firma no cubre el archivo
 *   entero, o el resumen firmado no es el de estos bytes, o la firma no valida
 *   con ningún certificado del documento. Cualquiera de esas cosas significa
 *   que el archivo no es el que emitió el Conservador. Un documento
 *   reimpreso desde un editor de texto cae aquí siempre.
 * - `indeterminado` NO es una aprobación. Significa que la firma es
 *   internamente coherente, que es bastante menos de lo que parece: cualquiera
 *   emite en dos minutos un certificado autofirmado con el nombre, el RUT, el
 *   cargo y el correo @conservador.cl del abogado que firma de verdad, y firma
 *   con él un documento inventado. Ese documento pasa todas las
 *   comprobaciones de integridad, porque la integridad solo dice que los bytes
 *   no se tocaron DESPUÉS de firmar, no quién firmó.
 *
 * Quién firmó lo decide la cadena de certificación, y para eso hacen falta los
 * certificados raíz de las entidades acreditadas ante el Ministerio de
 * Economía. Pásalos en `raicesAcreditadas`. Mientras esa lista esté vacía
 * —que es como viene— `firma.acreditada` es false para todo documento, sin
 * excepción, y ninguna cantidad de señales verdes cambia eso.
 *
 * Y aun con la cadena verificada, que el documento sea el que emitió el
 * Conservador no dice que describa la situación de hoy: una copia con vigencia
 * certifica el registro al día que dice. La confirmación que cierra el asunto
 * es el código de verificación consultado en el sitio del Conservador, donde
 * está 90 días desde la emisión. Eso no lo hace este módulo.
 */
export function examinarCertificadoCbr(buf, { raicesAcreditadas = [], firmantesAceptados = [] } = {}) {
  const señales = [];
  const rechazos = [];
  if (!Buffer.isBuffer(buf)) return { ok: false, error: 'No se recibió un archivo.' };
  if (buf.length === 0) return { ok: false, error: 'El archivo viene vacío.' };
  if (buf.length > MAX_BYTES) return { ok: false, error: 'El archivo es demasiado grande.' };
  if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') {
    return { ok: false, error: 'El archivo no es un PDF.' };
  }

  const meta = leerMetadatos(buf);
  const dic = leerDiccionarioDeFirma(buf);
  const texto = textoDeFlujos(buf);
  const campos = leerCampos(texto);
  const inscripcion = leerInmueble(texto);

  if (PRODUCTORES_DE_EDITOR.some((re) => re.test(meta.productor || '') || re.test(meta.creador || ''))) {
    señales.push('El archivo declara haber sido producido por un editor de texto, no por el sistema del Conservador.');
  }
  if (!dic.firmado) {
    rechazos.push('El archivo no trae ninguna firma electrónica incrustada.');
  } else if (dic.firmas > 1) {
    señales.push('El archivo trae ' + dic.firmas + ' diccionarios de firma; solo se verificó el primero.');
  }
  if (dic.firmado && !dic.rangoCoherente) {
    rechazos.push('El rango de bytes que declara la firma no es coherente con el archivo.');
  } else if (dic.firmado && !dic.cubreTodoElArchivo) {
    /* Firmar un documento inocuo y después agregarle una actualización
       incremental que cambia lo que se ve en pantalla es el ataque clásico
       contra los PDF firmados. Si la firma no llega hasta el último byte, no
       hay nada que discutir. */
    rechazos.push('La firma no cubre todo el archivo: hay bytes agregados después de firmar.');
  }
  if (!campos.codigoVerificacion) {
    señales.push('No se encontró el código de verificación, así que no hay con qué consultar al Conservador.');
  }

  const firma = dic.firmado && dic.rangoCoherente
    ? verificarPkcs7(dic.der, dic.firmado_bytes)
    : { integra: false, razon: dic.firmado ? 'rango de firma incoherente' : 'sin firma', firmante: null, emisor: null, certs: [], cert: null };

  if (dic.firmado && !firma.integra) {
    rechazos.push('La firma incrustada no valida: ' + firma.razon + '.');
  }

  let cadena = { acreditado: false, razon: 'la firma no es íntegra', largo: 0 };
  if (firma.integra) {
    const cuando = dic.fechaDeclarada ? Date.parse(dic.fechaDeclarada) : null;
    cadena = verificarCadena(firma.cert, firma.certs, raicesAcreditadas, cuando, firmantesAceptados);

    if (firma.autofirmado) {
      /* Es exactamente el documento que arma un falsificador: firma válida,
         datos del firmante copiados del documento real, y un certificado que
         se emitió a sí mismo. */
      rechazos.push('El certificado del firmante está autofirmado: no lo emitió ninguna entidad certificadora.');
    } else if (!cadena.acreditado) {
      señales.push('No se pudo comprobar que el emisor del certificado sea una entidad acreditada: ' + cadena.razon + '.');
    }

    const correo = firma.firmante?.correo || '';
    if (!correo.endsWith('@' + DOMINIO_CONSERVADOR)) {
      señales.push('El correo del firmante (' + (correo || 'sin correo') +
                   ') no es del dominio ' + DOMINIO_CONSERVADOR + '.');
    }
    if (cuando !== null &&
        (cuando < Date.parse(firma.certValidoDesde) || cuando > Date.parse(firma.certValidoHasta))) {
      rechazos.push('La fecha declarada de firma queda fuera de la vigencia del certificado del firmante.');
    }
  }

  const veredicto = rechazos.length ? 'rechazado' : 'indeterminado';
  const acreditada = cadena.acreditado === true && firma.integra === true && !rechazos.length;

  /* La inscripción se entrega siempre como lectura sin verificar, incluso con
     la firma íntegra. Entregarla como dato bueno le daba crédito a un
     documento autofirmado, y no hay forma de que quien llama se dé cuenta de
     que lo que recibió no se verificó contra nadie. */
  return {
    ok: true,
    veredicto,
    /* Lo que falta para que un `indeterminado` pueda volverse una decisión. */
    rechazos,
    firma: {
      presente: dic.firmado === true,
      /* `integra` es un hecho criptográfico estrecho: los bytes del archivo
         son los que estaban cuando se firmó. NO dice quién firmó. Nunca
         decidas con este campo solo. */
      integra: firma.integra === true,
      /* Esto es lo que habría que mirar para decidir, y hoy es false siempre
         porque no hay raíces acreditadas configuradas. */
      acreditada,
      razon: firma.razon,
      subFilter: dic.subFilter || null,
      cubreTodoElArchivo: dic.cubreTodoElArchivo === true,
      algoritmo: firma.algoritmo || null,
      fechaDeclarada: dic.fechaDeclarada || null,
      autofirmado: firma.autofirmado === true,
      /* La huella del certificado del firmante, que es lo que se pone en
         `firmantesAceptados`. Se entrega siempre, también en un documento
         rechazado, porque es el dato con que se configura la confianza. */
      huellaCertificado: firma.cert ? firma.cert.fingerprint256 : null,
      firmante: firma.firmante,
      emisor: firma.emisor || null,
      emisorRut: firma.emisorRut || null,
      certValidoDesde: firma.certValidoDesde || null,
      certValidoHasta: firma.certValidoHasta || null,
      cadena: {
        acreditado: cadena.acreditado === true,
        razon: cadena.razon,
        largo: cadena.largo,
        /* true: se aceptó por la lista de huellas, no porque la cadena llegara
           a una raíz acreditada. Quien muestre esto a alguien tiene que decir
           la diferencia. */
        porLista: cadena.porLista === true
      },
      revocacionConsultada: false,
      selladoDeTiempo: false
    },
    metadatos: meta,
    campos,
    inscripcionSinVerificar: inscripcion,
    señales,
    pendiente: [
      raicesAcreditadas.length || firmantesAceptados.length
        ? null
        : 'Configurar los certificados raíz de las entidades acreditadas: sin ellos no se puede saber quién firmó.',
      cadena.porLista
        ? 'Este documento se aceptó por una huella de certificado en lista blanca, no por su cadena de certificación. Reemplazar la lista por la raíz de la entidad acreditada.'
        : null,
      campos.codigoVerificacion
        ? 'Confirmar el código ' + campos.codigoVerificacion + ' en el sitio del Conservador.'
        : 'Sin código de verificación no hay forma de confirmarlo con el Conservador.'
    ].filter(Boolean)
  };
}

export { fechaPdf, textoDeFlujos, leerCampos, leerInmueble };
