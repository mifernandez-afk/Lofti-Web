import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizar, normalizarRut, digitoVerificador, rutValido,
  cotejarRut, cotejarNombre, numeroEnPalabras,
  normalizarDireccion, cotejarDireccion, mismoConjunto, evaluarTitularidad
} from './cotejo-identidad.js';
import { examinarCertificadoCbr } from './cbr-documento.js';
import fs from 'fs';
import path from 'path';

/* Los casos de aquí no son inventados: son las formas en que la misma persona
   aparece escrita en una cédula, en una inscripción del Conservador y en un
   formulario web. Cada uno que falle rechaza a alguien de verdad. */

test('normalizar quita tildes, eñes y mayúsculas', () => {
  assert.equal(normalizar('Juana Andrea Pérez Muñoz'), 'JUANA ANDREA PEREZ MUNOZ');
  assert.equal(normalizar('Muñoz Güell'), 'MUNOZ GUELL');
  assert.equal(normalizar('  dos   espacios '), 'DOS ESPACIOS');
  assert.equal(normalizar(null), '');
});

test('el dígito verificador se calcula con módulo 11', () => {
  assert.equal(digitoVerificador('15432876'), '9');
  assert.equal(digitoVerificador('18765432'), '7');
  assert.equal(digitoVerificador('7654321'), '6');
  assert.equal(rutValido('15.432.876-9'), true);
  assert.equal(rutValido('15.432.876-8'), false);
  assert.equal(rutValido('no es un rut'), false);
});

test('el RUT se normaliza venga como venga', () => {
  for (const v of ['15.432.876-9', '154328769', '15432876-9', ' 15.432.876 - 9 ']) {
    assert.equal(normalizarRut(v), '15432876-9', v);
  }
  assert.equal(normalizarRut('123'), null);
});

test('cotejarRut distingue falta de dato de desacuerdo', () => {
  assert.equal(cotejarRut('15.432.876-9', '154328769').coincide, true);
  assert.equal(cotejarRut('11.111.111-1', '15.432.876-9').coincide, false);
  // Un campo vacío no es un desacuerdo: todavía no se sabe.
  assert.equal(cotejarRut('', '15.432.876-9').coincide, null);
  assert.equal(cotejarRut('15.432.876-9', null).coincide, null);
  // Un RUT que no pasa el dígito verificador no se compara, se rechaza.
  assert.match(cotejarRut('15432876-8', '15432876-9').razon, /dígito verificador/);
});

test('el nombre coincide con tildes, mayúsculas y otro orden', () => {
  const doc = 'JUANA ANDREA PÉREZ MUÑOZ';
  for (const v of [
    'Juana Andrea Pérez Muñoz',
    'juana andrea perez munoz',
    'JUANA ANDREA PEREZ MUÑOZ',
    'Pérez Muñoz Juana Andrea',
    '  JUANA   ANDREA  PEREZ MUNOZ '
  ]) {
    const r = cotejarNombre(doc, v);
    assert.equal(r.coincide, true, v);
    assert.equal(r.puntaje, 1, v);
  }
});

test('un apellido que falta coincide; otra persona no', () => {
  const doc = 'JUANA ANDREA PÉREZ MUÑOZ';

  const faltaUno = cotejarNombre(doc, 'Juana Andrea Pérez');
  assert.equal(faltaUno.coincide, true);
  assert.ok(faltaUno.puntaje >= 0.8);

  // La falsificación del ejemplo: mismo inmueble, otra dueña.
  const otra = cotejarNombre(doc, 'Rosa Elena Soto Carrasco');
  assert.equal(otra.coincide, false);
  assert.ok(otra.puntaje < 0.5, 'dos nombres distintos no deben parecerse');

  // Una hermana comparte los dos apellidos y no es la misma persona.
  const hermana = cotejarNombre(doc, 'Carla Pérez Muñoz');
  assert.equal(hermana.coincide, false);

  // Una inicial no confirma: «M.» puede ser María o Marcela.
  const inicial = cotejarNombre(doc, 'J. Andrea Pérez Muñoz');
  assert.equal(inicial.coincide, false);
  assert.ok(inicial.puntaje < 1, 'una inicial no puede puntuar como coincidencia entera');

  assert.equal(cotejarNombre('', 'quien sea').coincide, null);
});

test('los números escritos con palabras se convierten a cifra', () => {
  assert.equal(numeroEnPalabras('trescientos quince'), 315);
  assert.equal(numeroEnPalabras('setecientos doce'), 712);
  assert.equal(numeroEnPalabras('mil doscientos treinta y cuatro'), 1234);
  assert.equal(numeroEnPalabras('cien'), 100);
  assert.equal(numeroEnPalabras('dos mil veintiséis'), 2026);
  assert.equal(numeroEnPalabras('Los Olmos'), null);
  assert.equal(numeroEnPalabras(''), null);
});

/* La frase tal como la escribe el Conservador. El número de la calle va
   después del número del departamento, que es el error fácil de cometer. */
const INSCRIPCION = 'Departamento número setecientos doce del cuarto piso, ' +
  'del Edificio ubicado en calle Los Olmos número trescientos quince, ' +
  'Comuna de Macul, Región Metropolitana';

test('la dirección de la inscripción se parte en calle, número, unidad y comuna', () => {
  const d = normalizarDireccion(INSCRIPCION);
  assert.equal(d.calle, 'LOS OLMOS');
  assert.equal(d.numero, 315, 'el número de la calle, no el del departamento');
  assert.deepEqual(d.unidad, { tipo: 'DEPARTAMENTO', numero: 712 });
  assert.equal(d.comuna, 'MACUL');
});

test('la dirección que escribe una persona se parte igual', () => {
  const d = normalizarDireccion({ direccion: 'Av. Los Olmos 315, Depto 712', comuna: 'Macul' });
  assert.equal(d.via, 'AVENIDA');
  assert.equal(d.calle, 'LOS OLMOS');
  assert.equal(d.numero, 315);
  assert.deepEqual(d.unidad, { tipo: 'DEPARTAMENTO', numero: 712 });
  assert.equal(d.comuna, 'MACUL');
});

test('cotejarDireccion acepta lo mismo escrito distinto', () => {
  for (const v of [
    { direccion: 'Los Olmos 315, depto 712', comuna: 'Macul' },
    { direccion: 'Av. Los Olmos 315 Depto 712', comuna: 'MACUL' },
    { direccion: 'los olmos 315, dpto. 712', comuna: 'macul' }
  ]) {
    assert.equal(cotejarDireccion(INSCRIPCION, v).coincide, true, v.direccion);
  }
});

test('cotejarDireccion rechaza lo que de verdad es otra dirección', () => {
  const no = (v) => cotejarDireccion(INSCRIPCION, v);
  assert.equal(no({ direccion: 'Los Olmos 316, depto 712', comuna: 'Macul' }).coincide, false);
  assert.equal(no({ direccion: 'Los Olmos 315, depto 713', comuna: 'Macul' }).coincide, false);
  assert.equal(no({ direccion: 'Vicuña Mackenna 315, depto 712', comuna: 'Macul' }).coincide, false);
  // La misma calle y número en otra comuna no es el mismo inmueble.
  const otraComuna = no({ direccion: 'Los Olmos 315, depto 712', comuna: 'Ñuñoa' });
  assert.equal(otraComuna.coincide, false);
  assert.match(otraComuna.razon, /comuna/);
});

test('lo que no se pudo comparar se dice, no se da por bueno', () => {
  const sinComuna = cotejarDireccion(INSCRIPCION, { direccion: 'Los Olmos 315, depto 712' });
  assert.equal(sinComuna.coincide, true);
  assert.match(sinComuna.razon, /no se pudo comparar/);

  const sinCalle = cotejarDireccion(INSCRIPCION, { direccion: '', comuna: 'Macul' });
  assert.equal(sinCalle.coincide, null);
});

test('la calle se compara entera, no como un nombre al que le falta un apellido', () => {
  /* A una persona se le puede caer un apellido y sigue siendo la misma; a una
     calle no. «Pedro de Valdivia» y «Valdivia» son dos calles distintas, y
     comparar calles con las reglas de los nombres las daba por la misma. */
  assert.equal(mismoConjunto('Los Olmos', 'los olmos'), true);
  assert.equal(mismoConjunto('Olmos, Los', 'Los Olmos'), true, 'el orden sí da igual');
  assert.equal(mismoConjunto('Pedro de Valdivia', 'Valdivia'), false);
  assert.equal(mismoConjunto('', ''), false);

  const conPedro = 'del Edificio ubicado en calle Pedro de Valdivia número trescientos quince, Comuna de Macul';
  assert.equal(cotejarDireccion(conPedro, { direccion: 'Valdivia 315', comuna: 'Macul' }).coincide, false);
  assert.equal(cotejarDireccion(conPedro, { direccion: 'Pedro de Valdivia 315', comuna: 'Macul' }).coincide, true);
});

/* ------------------------------------------------------------------ *
 * La regla de aprobación: sello de firma avanzada + RUT + nombre + dirección
 * ------------------------------------------------------------------ */

const SINTETICOS = path.join(import.meta.dirname, 'pruebas-cbr');
const RAIZ = fs.readFileSync(path.join(SINTETICOS, 'raiz-ficticia.pem'), 'utf8');
const FIRMADO = fs.readFileSync(path.join(SINTETICOS, 'firmado.pdf'));
const AUTOFIRMADO = fs.readFileSync(path.join(SINTETICOS, 'autofirmado.pdf'));

/* La cuenta que corresponde al titular del documento sintético. */
const CUENTA = {
  nombre: 'Persona Ficticia de Prueba',
  rut: '11.111.111-1',
  direccion: 'Los Olmos 315, depto 712',
  comuna: 'Macul'
};

const conRaiz = (buf) => examinarCertificadoCbr(buf, { raicesAcreditadas: [RAIZ] });

test('con sello y las tres coincidencias, el documento se aprueba', () => {
  const r = evaluarTitularidad(conRaiz(FIRMADO), CUENTA);
  assert.equal(r.veredicto, 'aprobado');
  assert.equal(r.rut.coincide, true);
  assert.equal(r.nombre.coincide, true);
  assert.equal(r.direccion.coincide, true);
  /* Una aprobación no borra lo que falta: el código del Conservador sigue sin
     consultarse y la copia certifica su fecha, no el día de hoy. */
  assert.ok(r.pendiente.some((p) => /c[óo]digo de verificaci[óo]n/i.test(p)));
  assert.ok(r.pendiente.some((p) => /no prueba que siga siendo/i.test(p)));
});

test('sin sello comprobable no se aprueba aunque todo coincida', () => {
  /* Es la condición que sostiene a las otras tres: sin cadena verificada, el
     titular y la dirección los escribió quien firmó, que puede ser cualquiera. */
  const r = evaluarTitularidad(examinarCertificadoCbr(FIRMADO), CUENTA);
  assert.equal(r.veredicto, 'indeterminado');
  assert.match(r.razon, /sello de firma electr[óo]nica avanzada/);
  assert.equal(r.rut, null, 'ni siquiera se cotejan los datos');
});

test('un autofirmado con los datos copiados no se aprueba', () => {
  const r = evaluarTitularidad(conRaiz(AUTOFIRMADO), CUENTA);
  assert.equal(r.veredicto, 'rechazado');
  assert.match(r.razon, /autofirmado/);
});

test('un dato que no cuadra rechaza, y dice cuál', () => {
  const otroRut = evaluarTitularidad(conRaiz(FIRMADO), { ...CUENTA, rut: '15.432.876-9' });
  assert.equal(otroRut.veredicto, 'rechazado');
  assert.match(otroRut.razon, /RUT/);

  const otraComuna = evaluarTitularidad(conRaiz(FIRMADO), { ...CUENTA, comuna: 'Ñuñoa' });
  assert.equal(otraComuna.veredicto, 'rechazado');
  assert.match(otraComuna.razon, /comuna es otra/);

  const otroNombre = evaluarTitularidad(conRaiz(FIRMADO), { ...CUENTA, nombre: 'Rosa Elena Soto Carrasco' });
  assert.equal(otroNombre.veredicto, 'rechazado');
  assert.match(otroNombre.razon, /nombre/);
});

test('un campo que falta deja indeterminado, no rechazado', () => {
  /* Quien todavía no cargó su RUT no es un impostor. */
  const r = evaluarTitularidad(conRaiz(FIRMADO), { ...CUENTA, rut: null });
  assert.equal(r.veredicto, 'indeterminado');
  assert.match(r.razon, /falta comparar rut/);
});

test('una entrada que no es un examen no se aprueba', () => {
  for (const basura of [null, undefined, {}, { ok: false }, 'aprobado', { ok: true, veredicto: 'aprobado' }]) {
    assert.notEqual(evaluarTitularidad(basura, CUENTA).veredicto, 'aprobado');
  }
});
