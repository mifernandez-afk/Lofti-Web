/**
 * Cotejo entre lo que dice un documento y lo que dice la cuenta.
 *
 * Tres comparaciones, de la más concluyente a la menos:
 *
 * 1. RUT. Es el único identificador único de verdad. Si el documento trae RUT
 *    y la cuenta trae RUT, esta es la comparación que manda y las otras dos
 *    sobran. Incluye el dígito verificador, así que un RUT inventado al azar
 *    se cae solo.
 * 2. Nombre. Tolera tildes, mayúsculas, orden de apellidos, apellidos que
 *    faltan e iniciales, porque las tres cosas pasan todo el tiempo: el
 *    Conservador escribe en mayúsculas sin tildes consistentes, la cédula
 *    escribe los dos apellidos y la persona a veces escribe uno. Un nombre que
 *    coincide NO prueba que sea la misma persona: hay homónimos.
 * 3. Dirección. La inscripción del Conservador escribe los números con
 *    palabras («calle Los Olmos número trescientos quince»), y la persona
 *    escribe «Los Olmos 315». Hay que convertir antes de comparar, y aun así
 *    dirección que coincide dice que el documento habla de ese inmueble, no
 *    que quien lo manda sea el dueño.
 *
 * Ninguna función de aquí decide. Devuelven qué coincidió, qué no, y por qué.
 * El umbral a partir del cual una coincidencia basta es una decisión del
 * negocio, no de este módulo, y para la propiedad de un inmueble en Chile la
 * respuesta concluyente la da el Conservador, no un parecido de cadenas.
 *
 * Y antes de cotejar nada: lo que diga un documento vale lo que valga el
 * documento. `cbr-documento.js` entrega la inscripción como
 * `inscripcionSinVerificar` a propósito, porque con `veredicto: 'rechazado'`
 * esa frase dice lo que quiso quien editó el archivo, y con
 * `indeterminado` dice lo que quiso quien lo firmó, que no es lo mismo que el
 * Conservador. Cotejar contra la cuenta un titular que salió de un documento
 * no verificado solo le pone un sello de aprobación a la falsificación.
 */

/* ------------------------------------------------------------------ *
 * Normalización
 * ------------------------------------------------------------------ */

/**
 * Quita tildes, pasa a mayúsculas y junta los espacios.
 *
 * La eñe se convierte en ene a propósito: «MUÑOZ» y «MUNOZ» son la misma
 * persona escribiendo desde dos teclados distintos, y tratarlas como distintas
 * rechaza a gente de verdad. La diéresis corre la misma suerte.
 */
export function normalizar(s) {
  if (typeof s !== 'string') return '';
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')   // marcas combinantes: tildes, eñe, diéresis
    .toUpperCase()
    .replace(/[^A-Z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Las dos cadenas tienen exactamente los mismos tokens significativos, en
 * cualquier orden. Para calles y comunas, donde a diferencia de un nombre de
 * persona no sobra ni falta ninguna palabra.
 */
export function mismoConjunto(x, y) {
  const a = tokens(x).slice().sort();
  const b = tokens(y).slice().sort();
  return a.length > 0 && a.length === b.length && a.every((t, i) => t === b[i]);
}

/** Partículas que no distinguen a nadie y estorban al comparar. */
const PARTICULAS = new Set(['DE', 'DEL', 'LA', 'LAS', 'LOS', 'Y', 'DA', 'DOS']);

/** Los tokens significativos de un nombre, sin partículas. */
function tokens(nombre) {
  return normalizar(nombre).split(' ').filter((t) => t && !PARTICULAS.has(t));
}

/* ------------------------------------------------------------------ *
 * RUT
 * ------------------------------------------------------------------ */

/** `15.432.876-9`, `154328769`, `15432876-9` a `15432876-9`. Null si no calza. */
export function normalizarRut(s) {
  if (typeof s !== 'string') return null;
  const limpio = s.replace(/[.\s]/g, '').replace(/-/g, '').toUpperCase();
  if (!/^\d{7,8}[\dK]$/.test(limpio)) return null;
  return limpio.slice(0, -1) + '-' + limpio.slice(-1);
}

/** El dígito verificador que le corresponde a un cuerpo de RUT (módulo 11). */
export function digitoVerificador(cuerpo) {
  let suma = 0;
  let factor = 2;
  for (let i = String(cuerpo).length - 1; i >= 0; i--) {
    suma += Number(String(cuerpo)[i]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const resto = 11 - (suma % 11);
  if (resto === 11) return '0';
  if (resto === 10) return 'K';
  return String(resto);
}

/** Un RUT es válido si su dígito verificador cuadra. */
export function rutValido(s) {
  const r = normalizarRut(s);
  if (!r) return false;
  const [cuerpo, dv] = r.split('-');
  return digitoVerificador(cuerpo) === dv;
}

/**
 * Compara el RUT del documento con el de la cuenta.
 *
 * `coincide: null` significa que falta un dato, que no es lo mismo que no
 * coincidir: tratar un campo vacío como desacuerdo rechaza a quien todavía no
 * lo ha cargado.
 */
export function cotejarRut(documento, cuenta) {
  const a = normalizarRut(documento);
  const b = normalizarRut(cuenta);
  if (!a || !b) return { coincide: null, razon: 'falta el RUT en el documento o en la cuenta', a, b };
  if (!rutValido(a)) return { coincide: false, razon: 'el RUT del documento no pasa el dígito verificador', a, b };
  if (!rutValido(b)) return { coincide: false, razon: 'el RUT de la cuenta no pasa el dígito verificador', a, b };
  if (a === b) return { coincide: true, razon: 'el RUT es el mismo', a, b };
  return { coincide: false, razon: 'el RUT del documento es de otra persona', a, b };
}

/* ------------------------------------------------------------------ *
 * Nombre
 * ------------------------------------------------------------------ */

/** Dos tokens casan si son iguales, o si uno es la inicial del otro. */
function casanTokens(x, y) {
  if (x === y) return true;
  if (x.length === 1 && y.startsWith(x)) return true;
  if (y.length === 1 && x.startsWith(y)) return true;
  return false;
}

/**
 * Compara dos nombres sin importar tildes, mayúsculas ni el orden.
 *
 * Devuelve `puntaje` entre 0 y 1 y la razón. Qué puntaje basta lo decide quien
 * llama: para dejar pasar un contrato probablemente nada menos que 1, y para
 * mandar a revisión manual bastante menos.
 *
 * El orden no importa porque el Conservador escribe «FERNÁNDEZ IBÁÑEZ, MARÍA
 * IGNACIA» en unos campos y «MARÍA IGNACIA FERNÁNDEZ IBÁÑEZ» en otros, y
 * exigir un orden rechazaría a la misma persona según de dónde se leyó.
 */
export function cotejarNombre(documento, cuenta) {
  const a = tokens(documento);
  const b = tokens(cuenta);
  if (!a.length || !b.length) {
    return { coincide: null, puntaje: 0, razon: 'falta el nombre en el documento o en la cuenta' };
  }

  if (a.length === b.length && a.every((t, i) => t === b[i])) {
    return { coincide: true, puntaje: 1, razon: 'el nombre es el mismo' };
  }

  // Emparejamiento sin orden: cada token se usa una sola vez.
  const libres = b.slice();
  let pares = 0;
  let exactos = 0;
  let peso = 0;
  for (const t of a) {
    let i = libres.findIndex((u) => u === t);
    if (i !== -1) { exactos++; peso += 1; }
    else {
      i = libres.findIndex((u) => casanTokens(t, u));
      /* Una inicial vale la mitad: «M. Fernández» puede ser María o Marcela.
         Contarla entera daba puntaje 1 a un nombre que no se pudo confirmar. */
      if (i !== -1) peso += 0.5;
    }
    if (i !== -1) { pares++; libres.splice(i, 1); }
  }

  const puntaje = (2 * peso) / (a.length + b.length);

  if (pares === Math.min(a.length, b.length) && exactos === pares) {
    const sobran = Math.abs(a.length - b.length);
    if (sobran === 0) {
      return { coincide: true, puntaje: 1, razon: 'el nombre es el mismo en otro orden' };
    }
    return {
      coincide: true,
      puntaje: Math.max(0.8, puntaje),
      razon: `coinciden todos los nombres informados; a uno de los dos le faltan ${sobran}`
    };
  }

  if (puntaje >= 0.5) {
    return { coincide: false, puntaje, razon: 'el nombre se parece pero no es el mismo' };
  }
  return { coincide: false, puntaje, razon: 'el nombre es de otra persona' };
}

/* ------------------------------------------------------------------ *
 * Números escritos con palabras
 * ------------------------------------------------------------------ */

const UNIDADES = {
  CERO: 0, UN: 1, UNO: 1, UNA: 1, DOS: 2, TRES: 3, CUATRO: 4, CINCO: 5,
  SEIS: 6, SIETE: 7, OCHO: 8, NUEVE: 9, DIEZ: 10, ONCE: 11, DOCE: 12,
  TRECE: 13, CATORCE: 14, QUINCE: 15, DIECISEIS: 16, DIECISIETE: 17,
  DIECIOCHO: 18, DIECINUEVE: 19, VEINTE: 20, VEINTIUNO: 21, VEINTIUN: 21,
  VEINTIDOS: 22, VEINTITRES: 23, VEINTICUATRO: 24, VEINTICINCO: 25,
  VEINTISEIS: 26, VEINTISIETE: 27, VEINTIOCHO: 28, VEINTINUEVE: 29,
  TREINTA: 30, CUARENTA: 40, CINCUENTA: 50, SESENTA: 60, SETENTA: 70,
  OCHENTA: 80, NOVENTA: 90
};

const CENTENAS = {
  CIEN: 100, CIENTO: 100, DOSCIENTOS: 200, DOSCIENTAS: 200,
  TRESCIENTOS: 300, TRESCIENTAS: 300, CUATROCIENTOS: 400, CUATROCIENTAS: 400,
  QUINIENTOS: 500, QUINIENTAS: 500, SEISCIENTOS: 600, SEISCIENTAS: 600,
  SETECIENTOS: 700, SETECIENTAS: 700, OCHOCIENTOS: 800, OCHOCIENTAS: 800,
  NOVECIENTOS: 900, NOVECIENTAS: 900
};

/**
 * Convierte un número escrito con palabras a cifra. Devuelve null si la frase
 * no es un número.
 *
 * Hace falta porque la inscripción del Conservador no escribe cifras: dice
 * «calle Los Olmos número trescientos quince» donde la persona escribe
 * «Los Olmos 315». Cubre hasta 9999, que es todo lo que aparece en un número de
 * calle o de departamento.
 */
export function numeroEnPalabras(frase) {
  const ts = normalizar(frase).split(' ').filter(Boolean);
  if (!ts.length) return null;
  let total = 0;
  let parcial = 0;
  let vistos = 0;
  for (const t of ts) {
    if (t === 'MIL') {
      total += (parcial || 1) * 1000;
      parcial = 0;
      vistos++;
      continue;
    }
    if (t === 'Y') continue;
    if (CENTENAS[t] !== undefined) { parcial += CENTENAS[t]; vistos++; continue; }
    if (UNIDADES[t] !== undefined) { parcial += UNIDADES[t]; vistos++; continue; }
    return null;                       // una palabra que no es número: no lo es
  }
  if (!vistos) return null;
  return total + parcial;
}

/* ------------------------------------------------------------------ *
 * Dirección
 * ------------------------------------------------------------------ */

/** Abreviaturas de vía que significan lo mismo. */
const VIAS = [
  [/^(AV|AVDA|AVE|AVENIDA)$/, 'AVENIDA'],
  [/^(PJE|PSJE|PASAJE)$/, 'PASAJE'],
  [/^(CL|CLL|CALLE)$/, 'CALLE'],
  [/^(CAM|CAMINO)$/, 'CAMINO'],
  [/^(SUBIDA|SUB)$/, 'SUBIDA']
];

/** Abreviaturas de unidad dentro del edificio. */
const UNIDAD = [
  [/^(DEPTO|DEPT|DPTO|DP|DEPARTAMENTO)$/, 'DEPARTAMENTO'],
  [/^(OF|OFIC|OFICINA)$/, 'OFICINA'],
  [/^(CASA|CS)$/, 'CASA'],
  [/^(BOD|BODEGA)$/, 'BODEGA'],
  [/^(EST|ESTAC|ESTACIONAMIENTO)$/, 'ESTACIONAMIENTO']
];

function canonico(token, tabla) {
  for (const [re, valor] of tabla) if (re.test(token)) return valor;
  return null;
}

/**
 * Parte una dirección en vía, calle, número, unidad y comuna.
 *
 * Acepta tanto «Los Olmos 315, depto 712, Macul» como la forma del
 * Conservador, «calle Los Olmos número trescientos quince ... Comuna de
 * Macul», porque las dos entran al mismo cotejo.
 */
export function normalizarDireccion(entrada) {
  /* La cuenta guarda la comuna en su propio campo y la escribe sin la palabra
     «comuna», así que adivinarla del texto la dejaba siempre en null y el
     cotejo daba por buena una dirección en otra comuna. Quien llama la pasa
     aparte: `{ direccion, comuna }`. */
  const esObjeto = entrada && typeof entrada === 'object';
  const texto = esObjeto ? entrada.direccion : entrada;
  const comunaDada = esObjeto ? normalizar(entrada.comuna) : '';

  const t = normalizar(texto);
  if (!t && !comunaDada) {
    return { via: null, calle: null, numero: null, unidad: null, comuna: null, crudo: '' };
  }

  const comunaM = /COMUNA(?:\s+DE)?\s+([A-Z ]{3,40}?)(?:\s+(?:REGION|PROVINCIA|CHILE|COMUNA)\b|$)/.exec(t);
  const comuna = comunaDada || (comunaM ? comunaM[1].trim() : null);

  /* Lee un número a partir de una posición: en cifra, o en palabras tras
     «NUMERO». Devuelve también dónde terminó, para seguir leyendo. */
  const numeroDesde = (cola) => {
    const cifra = /^\s*(?:N(?:UMERO|RO|°|º)?\.?\s*)?(\d{1,5})\b/.exec(cola);
    if (cifra) return Number(cifra[1]);
    const palabras = /^\s*N(?:UMERO|RO)?\.?\s+([A-Z ]{3,60}?)(?:\s+DEL?\s|\s+COMUNA\b|\s*,|$)/.exec(cola);
    return palabras ? numeroEnPalabras(palabras[1]) : null;
  };

  // Unidad: «DEPARTAMENTO NUMERO CUATROCIENTOS CUATRO» o «DEPTO 404».
  let unidad = null;
  let finUnidad = -1;
  for (const [re, nombre] of UNIDAD) {
    const palabra = t.split(' ').find((x) => re.test(x));
    if (!palabra) continue;
    const i = t.indexOf(palabra);
    const valor = numeroDesde(t.slice(i + palabra.length));
    if (valor !== null) { unidad = { tipo: nombre, numero: valor }; finUnidad = i + palabra.length; break; }
  }

  // Vía y calle: lo que va entre la palabra de vía y el número.
  let via = null;
  let calle = null;
  let trasCalle = null;
  const palabras = t.split(' ');
  for (let i = 0; i < palabras.length; i++) {
    const v = canonico(palabras[i], VIAS);
    if (!v) continue;
    via = v;
    const resto = palabras.slice(i + 1);
    const corte = resto.findIndex((w) => /^\d/.test(w) || /^N(UMERO|RO)?\.?$/.test(w));
    calle = (corte === -1 ? resto : resto.slice(0, corte)).join(' ').trim() || null;
    trasCalle = corte === -1 ? '' : resto.slice(corte).join(' ');
    break;
  }
  if (!calle) {
    // Sin palabra de vía: la calle es lo que va antes del primer número.
    const corte = palabras.findIndex((w) => /^\d/.test(w));
    if (corte > 0) {
      calle = palabras.slice(0, corte).join(' ');
      trasCalle = palabras.slice(corte).join(' ');
    }
  }

  /* El número de la calle es el que sigue al nombre de la calle, no el primero
     del texto: la inscripción empieza por «Departamento número cuatrocientos
     cuatro», y tomar ese dejaba la calle en el número del departamento y
     hacía fallar el cotejo contra una dirección correcta. */
  let numero = trasCalle !== null ? numeroDesde(trasCalle) : null;
  if (numero === null && finUnidad !== -1) numero = numeroDesde(t.slice(finUnidad));
  if (numero === null) {
    const cifra = /(?:^|\s)(\d{1,5})(?=\s|,|$)/.exec(t);
    if (cifra) numero = Number(cifra[1]);
  }

  // La calle puede haberse comido el tipo de unidad que la antecede.
  if (calle) calle = calle.replace(/\b(DEL?|EDIFICIO|UBICADO|EN)\b/g, ' ').replace(/\s+/g, ' ').trim() || null;

  return { via, calle: calle || null, numero, unidad, comuna, crudo: t };
}

/**
 * Compara la dirección del documento con la que declara la cuenta.
 *
 * Lo que decide es calle + número + unidad; la comuna confirma. Una comuna
 * distinta con la misma calle y número no es una coincidencia: hay una calle
 * Los Alerces en media docena de comunas.
 *
 * Cada lado puede ser un texto o `{ direccion, comuna }`. Pasa la comuna
 * aparte siempre que la tengas en su propio campo, que es el caso de la cuenta.
 */
export function cotejarDireccion(documento, cuenta) {
  const a = normalizarDireccion(documento);
  const b = normalizarDireccion(cuenta);
  const detalle = { documento: a, cuenta: b };

  if (!a.calle || !b.calle) {
    return { coincide: null, razon: 'falta la calle en el documento o en la cuenta', ...detalle };
  }

  /* La calle se compara entera, no como un nombre de persona: a un nombre se
     le puede caer un apellido y sigue siendo la misma persona, pero «Pedro de
     Valdivia» y «Valdivia» son dos calles, y `cotejarNombre` las daba por la
     misma porque le faltaba un token a una. El orden sí da igual, por si una
     viene como «Olmos, Los». */
  const mismaCalle = mismoConjunto(a.calle, b.calle);
  const mismoNumero = a.numero !== null && b.numero !== null && a.numero === b.numero;
  const mismaComuna = a.comuna && b.comuna ? mismoConjunto(a.comuna, b.comuna) : null;

  const unidadA = a.unidad ? a.unidad.numero : null;
  const unidadB = b.unidad ? b.unidad.numero : null;
  const mismaUnidad = unidadA !== null && unidadB !== null ? unidadA === unidadB : null;

  if (!mismaCalle) return { coincide: false, razon: 'la calle es otra', ...detalle };
  if (a.numero === null || b.numero === null) {
    return { coincide: null, razon: 'falta el número de la calle', ...detalle };
  }
  if (!mismoNumero) return { coincide: false, razon: 'el número de la calle es otro', ...detalle };
  if (mismaComuna === false) return { coincide: false, razon: 'la comuna es otra', ...detalle };
  if (mismaUnidad === false) {
    return { coincide: false, razon: 'es el mismo edificio pero otra unidad', ...detalle };
  }

  const faltas = [];
  if (mismaComuna === null) faltas.push('la comuna');
  if (mismaUnidad === null && (a.unidad || b.unidad)) faltas.push('el número de la unidad');
  return {
    coincide: true,
    razon: faltas.length
      ? 'coinciden calle y número; no se pudo comparar ' + faltas.join(' ni ')
      : 'coinciden calle, número, unidad y comuna',
    ...detalle
  };
}

/**
 * Decide si un certificado del Conservador acredita que el titular del
 * inmueble es el dueño de la cuenta.
 *
 * La regla es de negocio, no criptográfica, y la fijó la dueña del proyecto:
 * con sello de firma avanzada y coincidencia de RUT, nombre y dirección, el
 * documento se aprueba. Las cuatro condiciones son obligatorias, y la primera
 * es la que sostiene a las otras tres: sin cadena acreditada, el titular que
 * se cotejó lo escribió quien firmó el documento, que puede ser cualquiera.
 * Por eso `examinarCertificadoCbr` nunca devuelve «aprobado» y esta función
 * sí: el módulo de abajo dice qué pudo verificar, y esta arma el veredicto.
 *
 * Lo que una aprobación NO dice, y queda en `pendiente`:
 * - Que siga siendo el dueño HOY. La copia certifica el registro al día que
 *   dice. Un documento legítimo de hace ocho meses puede describir a alguien
 *   que ya vendió.
 * - Que el código de verificación exista en el sitio del Conservador. Esa es
 *   la comprobación que cierra el asunto y no la hace este código.
 * - Que el certificado del firmante no esté revocado.
 *
 * @param {object} examen lo que devolvió `examinarCertificadoCbr`
 * @param {object} cuenta `{ nombre, rut, direccion, comuna }` de la cuenta
 */
export function evaluarTitularidad(examen, cuenta, opciones = {}) {
  const {
    /* El momento en que el dueño sube el archivo. Contra esto se miden las
       fechas, no contra el momento en que corre este código: un documento que
       estaba vigente cuando se subió no vence porque el servidor lo revise
       tres días después. */
    subidoEn = Date.now(),
    /* Antigüedad máxima que Lofti pide, en días. 30 es lo que registro.html
       le promete al dueño; si cambia aquí, tiene que cambiar allá. */
    diasDeAntiguedad = 30
  } = opciones;

  const no = (veredicto, razon, extra = {}) => ({
    veredicto, razon, rut: null, nombre: null, direccion: null, fechas: null, pendiente: [], ...extra
  });

  if (!examen || typeof examen !== 'object' || examen.ok !== true) {
    return no('rechazado', 'no se pudo leer el documento');
  }
  if (examen.veredicto === 'rechazado') {
    return no('rechazado', examen.rechazos && examen.rechazos.length
      ? examen.rechazos[0]
      : 'el documento se rechazó al verificar la firma');
  }
  /* El sello. Sin esto no hay nada que cotejar: el nombre y la dirección del
     documento son los que escribió quien lo firmó. */
  if (!examen.firma || examen.firma.acreditada !== true) {
    return no('indeterminado', 'el documento no tiene sello de firma electrónica avanzada comprobable: ' +
      ((examen.firma && examen.firma.cadena && examen.firma.cadena.razon) || 'no se verificó la cadena de certificación'));
  }

  /* ---- Fechas, medidas contra el momento de la subida ---------------- *
     Dos plazos distintos, de dos fuentes distintas, y conviene no mezclarlos:

     - VENCIMIENTO: el propio documento dice que estará disponible para
       verificar en el sitio del Conservador «por 90 días contados desde la
       fecha de su emisión». Pasado ese plazo ya no hay forma de confirmarlo
       contra nadie, así que no es una preferencia de Lofti: es que la
       comprobación que cierra el asunto dejó de existir.
     - ANTIGÜEDAD: cuántos días acepta Lofti. Es una regla de negocio, más
       estricta, y la que ya está publicada en registro.html. Una copia de
       hace dos meses puede ser auténtica y describir a alguien que ya vendió.

     Las dos fechas van dentro del rango firmado, así que no se pueden mover
     sin romper la firma, y el sello ya se comprobó más arriba. */
  const campos = examen.campos || {};
  const emision = campos.fechaEmision ? Date.parse(campos.fechaEmision) : null;
  const ventana = Number(campos.diasDeVerificacion) > 0 ? Number(campos.diasDeVerificacion) : 90;
  const dia = 86400000;

  const fechas = {
    emision: campos.fechaEmision || null,
    vigenteAlDia: campos.vigenteAlDia || null,
    subidoEn: new Date(subidoEn).toISOString(),
    diasAlSubir: emision ? Math.floor((subidoEn - emision) / dia) : null,
    venceEl: emision ? new Date(emision + ventana * dia).toISOString() : null,
    diasDeVerificacion: ventana,
    diasDeAntiguedad
  };

  if (!emision) {
    return no('indeterminado', 'no se pudo leer la fecha de emisión del documento', { fechas });
  }
  if (fechas.diasAlSubir < 0) {
    /* Emitido después de subirse. O el reloj de quien sube está mal, o el
       documento no es lo que dice ser. En cualquier caso no se aprueba. */
    return no('rechazado', 'el documento dice haberse emitido después de la fecha en que se subió', { fechas });
  }
  if (fechas.diasAlSubir > ventana) {
    return no('rechazado',
      'el documento está vencido: se emitió hace ' + fechas.diasAlSubir + ' días y el Conservador solo ' +
      'permite verificarlo durante ' + ventana + ' días desde su emisión', { fechas, vencido: true });
  }
  if (fechas.diasAlSubir > diasDeAntiguedad) {
    return no('rechazado',
      'el documento tiene ' + fechas.diasAlSubir + ' días y se piden menos de ' + diasDeAntiguedad,
      { fechas, antiguo: true });
  }

  const i = examen.inscripcionSinVerificar || {};
  const rut = cotejarRut(i.rut, cuenta && cuenta.rut);
  const nombre = cotejarNombre(i.titular, cuenta && cuenta.nombre);
  const direccion = cotejarDireccion({ direccion: i.inmueble }, cuenta);
  const tres = { rut, nombre, direccion };

  const pendiente = [
    'Confirmar el código de verificación en el sitio del Conservador: es la comprobación definitiva y no la hace este código.',
    'La copia certifica el registro al ' + (campos.vigenteAlDia || campos.fechaEmision || '').slice(0, 10) +
      ', no al día de hoy: no prueba que siga siendo el dueño.',
    examen.revocacionConsultada ? null : 'No se consultó si el certificado del firmante está revocado.',
    examen.firma.cadena && examen.firma.cadena.porLista
      ? 'El sello se aceptó por una huella de certificado en lista blanca, no por su cadena de certificación.'
      : null
  ].filter(Boolean);

  /* Un desacuerdo rechaza. Un campo que falta no: deja el veredicto en
     indeterminado, porque quien todavía no cargó su RUT no es un impostor. */
  const discrepa = Object.entries(tres).filter(([, v]) => v.coincide === false);
  if (discrepa.length) {
    return { veredicto: 'rechazado', razon: discrepa.map(([, v]) => v.razon).join('; '), ...tres, fechas, pendiente };
  }
  const faltan = Object.entries(tres).filter(([, v]) => v.coincide !== true);
  if (faltan.length) {
    return {
      veredicto: 'indeterminado',
      razon: 'falta comparar ' + faltan.map(([k]) => k).join(' y ') + ': ' + faltan.map(([, v]) => v.razon).join('; '),
      ...tres, fechas, pendiente
    };
  }

  return {
    veredicto: 'aprobado',
    razon: 'sello de firma avanzada comprobado, documento vigente, coinciden RUT, nombre y dirección',
    ...tres, fechas, pendiente
  };
}
