/**
 * Verificación de un certificado del Conservador de Bienes Raíces.
 *
 * Qué prueba y qué no, porque de eso depende para qué sirve:
 *
 * - La firma SÍ es prueba de integridad. El Conservador de Santiago emite sus
 *   copias con una firma PKCS#7 incrustada (`adbe.pkcs7.sha1`) que cubre todos
 *   los bytes del archivo. Si la firma valida, el PDF es byte a byte el que
 *   emitió el Conservador. Cambiar una letra, reimprimirlo desde Word o
 *   recomprimirlo rompe la firma sin excepción: no hay forma de alterar el
 *   documento y conservar la firma sin la llave privada del firmante.
 * - La firma NO prueba que el certificado siga vigente hoy. La copia con
 *   vigencia certifica el estado del registro al día que dice, no al de la
 *   consulta. Un documento legítimo de hace ocho meses puede describir a un
 *   dueño que ya vendió.
 * - La cadena de certificación NO se verifica aquí. Este módulo lee quién
 *   firmó y quién emitió su certificado, pero no comprueba que el emisor sea
 *   una entidad acreditada ante el Ministerio de Economía, porque eso exige
 *   tener los certificados raíz de las acreditadas y consultar revocación
 *   (OCSP o CRL) a la fecha de firma. Mientras eso no exista, `emisor` es un
 *   dato para revisar, no un sello de confianza.
 * - La fecha de firma NO está sellada por un tercero. Viene del campo `/M` del
 *   diccionario de firma. Está dentro del rango firmado, así que nadie puede
 *   cambiarla sin romper la firma, pero la declara el propio firmante: no hay
 *   token de sellado de tiempo (RFC 3161) en estos documentos.
 * - Los metadatos (`/Producer`, `/Creator`) NO son prueba de nada. Se editan
 *   con cualquier herramienta. Que digan «Microsoft Word» en un documento del
 *   Conservador es una señal fuerte de reimpresión, pero una señal.
 *
 * Por eso ninguna función de aquí devuelve «auténtico». Devuelven qué validó,
 * qué no se pudo validar y una lista de señales. El veredicto lo arma el flujo
 * de negocio, y para un documento del Conservador la confirmación definitiva
 * es el código de verificación consultado en el sitio del propio Conservador,
 * donde está disponible 90 días desde su emisión.
 *
 * Entrada no confiable: el PDF lo sube un desconocido. Todo va acotado, nada
 * lanza por un archivo mal formado y ningún recorrido depende de que el
 * archivo diga la verdad sobre su propio tamaño.
 */

import crypto from 'crypto';
import zlib from 'zlib';

/** Más allá de esto no es un certificado del Conservador, es otra cosa. */
const MAX_BYTES = 20 * 1024 * 1024;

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
  const mRango = /\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/.exec(txt);
  if (!mRango) return { firmado: false };

  const [a, b, c, d] = mRango.slice(1).map(Number);
  if (a !== 0 || b <= 0 || c <= a + b || d <= 0 || c + d > buf.length) {
    return { firmado: true, rangoCoherente: false, a, b, c, d };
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
  if (b.length >= 2 && b[0] === 0xfe && b[1] === 0xff) return b.subarray(2).swap16().toString('utf16le');
  if (b.length >= 2 && b[0] === 0xff && b[1] === 0xfe) return b.subarray(2).toString('utf16le');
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
  while ((i = buf.indexOf('stream', i)) !== -1 && vueltas++ < 500) {
    let s = i + 6;
    if (buf[s] === 0x0d) s++;
    if (buf[s] === 0x0a) s++;
    const fin = buf.indexOf('endstream', s);
    if (fin === -1) break;
    try {
      const inf = zlib.inflateSync(buf.subarray(s, fin), { maxOutputLength: 4 * 1024 * 1024 });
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
    rolAvaluo: uno(/Rol\s+de\s+aval[úu]o\s+n[úu]mero\s+(\d+(?:\s*-\s*\d+)*)/i)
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
  const no = (razon) => ({ valida: false, razon, firmante: null, emisor: null });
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

  // 1. El digest declarado tiene que ser el de los bytes del archivo.
  const algo = contenidoFirmado.length === 32 ? 'sha256' : 'sha1';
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
      valida: true,
      razon: null,
      algoritmo: algo,
      firmante: datosDeCertificado(cert),
      emisor: campoDn(cert.issuer, 'CN') || cert.issuer,
      emisorRut: campoDn(cert.issuer, 'serialNumber'),
      certValidoDesde: new Date(cert.validFrom).toISOString(),
      certValidoHasta: new Date(cert.validTo).toISOString()
    };
  }
  return no('la firma no valida con ninguno de los certificados del documento');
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
 * Devuelve lo que se pudo comprobar, lo que no, y las señales. No emite
 * veredicto de autenticidad: con la firma válida el archivo es el que emitió
 * el Conservador, pero quién es el dueño hoy solo lo dice el Conservador, y
 * para eso está `campos.codigoVerificacion`.
 */
export function examinarCertificadoCbr(buf) {
  const señales = [];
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
    señales.push('El archivo no trae ninguna firma electrónica incrustada.');
  } else if (!dic.rangoCoherente) {
    señales.push('El rango de bytes que declara la firma no es coherente con el archivo.');
  } else if (!dic.cubreTodoElArchivo) {
    señales.push('La firma no cubre todo el archivo: hay bytes agregados después de firmar.');
  }
  if (!campos.codigoVerificacion) {
    señales.push('No se encontró el código de verificación, así que no hay con qué consultar al Conservador.');
  }

  const firma = dic.firmado && dic.rangoCoherente
    ? verificarPkcs7(dic.der, dic.firmado_bytes)
    : { valida: false, razon: dic.firmado ? 'rango de firma incoherente' : 'sin firma', firmante: null, emisor: null };

  if (dic.firmado && !firma.valida) {
    señales.push('La firma incrustada no valida: ' + firma.razon + '.');
  }
  if (firma.valida) {
    const correo = firma.firmante?.correo || '';
    if (!correo.endsWith('@' + DOMINIO_CONSERVADOR)) {
      señales.push('La firma valida, pero el correo del firmante (' + (correo || 'sin correo') +
                   ') no es del dominio ' + DOMINIO_CONSERVADOR + '.');
    }
    if (dic.fechaDeclarada) {
      const t = Date.parse(dic.fechaDeclarada);
      if (t < Date.parse(firma.certValidoDesde) || t > Date.parse(firma.certValidoHasta)) {
        señales.push('La fecha declarada de firma queda fuera de la vigencia del certificado del firmante.');
      }
    }
  }

  return {
    ok: true,
    firma: {
      presente: dic.firmado === true,
      valida: firma.valida === true,
      razon: firma.razon,
      subFilter: dic.subFilter || null,
      cubreTodoElArchivo: dic.cubreTodoElArchivo === true,
      algoritmo: firma.algoritmo || null,
      fechaDeclarada: dic.fechaDeclarada || null,
      firmante: firma.firmante,
      emisor: firma.emisor || null,
      emisorRut: firma.emisorRut || null,
      certValidoDesde: firma.certValidoDesde || null,
      certValidoHasta: firma.certValidoHasta || null,
      /* No se comprobó que el emisor esté acreditado ni que su certificado
         siguiera vigente al firmar. Hace falta la lista de raíces acreditadas
         y una consulta de revocación. */
      cadenaVerificada: false,
      revocacionConsultada: false,
      selladoDeTiempo: false
    },
    metadatos: meta,
    campos,
    /* Vale solo si `firma.valida`. Sin firma válida, esta frase dice lo que
       quiso quien editó el archivo, y cotejarla contra la cuenta sería darle
       crédito a la falsificación. */
    inscripcion: firma.valida ? inscripcion : { titular: null, rut: null, inmueble: null },
    inscripcionSinVerificar: firma.valida ? null : inscripcion,
    señales,
    /* La única confirmación concluyente, y no la hace este módulo. */
    pendiente: campos.codigoVerificacion
      ? 'Confirmar el código ' + campos.codigoVerificacion + ' en el sitio del Conservador.'
      : 'Sin código de verificación no hay forma de confirmarlo con el Conservador.'
  };
}

export { fechaPdf, textoDeFlujos, leerCampos, leerInmueble };
