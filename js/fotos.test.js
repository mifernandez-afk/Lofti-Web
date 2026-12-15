import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MINIMO_FOTOS, recursoDeAviso, revisarFotosDeAviso } from './fotos-core.mjs';

const fotos = (n, portadas = 1) =>
  Array.from({ length: n }, (_, i) => ({ id: 'f' + i, portada: i < portadas }));

test('un aviso sin fotografías no se publica', () => {
  const r = revisarFotosDeAviso([]);
  assert.equal(r.ok, false);
  assert.equal(r.faltan, 5);
  assert.match(r.error, /todavía no tiene fotografías/);
});

test('cuatro no bastan, y el mensaje dice cuántas faltan', () => {
  const r = revisarFotosDeAviso(fotos(4));
  assert.equal(r.ok, false);
  assert.equal(r.faltan, 1);
  assert.match(r.error, /falta 1 fotografía: tienes 4 de 5/);

  const dos = revisarFotosDeAviso(fotos(3));
  assert.equal(dos.faltan, 2);
  assert.match(dos.error, /faltan 2 fotografías/);
});

test('cinco sin portada tampoco', () => {
  const r = revisarFotosDeAviso(fotos(5, 0));
  assert.equal(r.ok, false);
  assert.equal(r.faltan, 0, 'no faltan fotos: falta elegir cuál es la portada');
  assert.match(r.error, /portada/);
});

test('dos portadas deciden cosas distintas: se rechaza', () => {
  const r = revisarFotosDeAviso(fotos(5, 2));
  assert.equal(r.ok, false);
  assert.match(r.error, /2 fotografías marcadas como portada/);
});

test('cinco con una portada se publica', () => {
  const r = revisarFotosDeAviso(fotos(5));
  assert.equal(r.ok, true);
  assert.equal(r.portada, 'f0');
});

test('lo que no es una lista se trata como vacío, no revienta', () => {
  for (const basura of [null, undefined, 'cinco', 42, {}]) {
    assert.equal(revisarFotosDeAviso(basura).ok, false);
  }
});

test('el recurso lleva dueño y propiedad, nunca una constante', () => {
  assert.equal(recursoDeAviso(7, 'p-99'), 'property:7:p-99');
  assert.equal(recursoDeAviso('7', 'p-99'), 'property:7:p-99', 'el tipo del id no cambia el recurso');
  /* Dos borradores del mismo dueño no comparten cubeta. */
  assert.notEqual(recursoDeAviso(7, 'p-1'), recursoDeAviso(7, 'p-2'));
  /* Dos dueños distintos tampoco, aunque el id de propiedad coincida. */
  assert.notEqual(recursoDeAviso(7, 'p-1'), recursoDeAviso(8, 'p-1'));
});

test('sin dueño o sin propiedad se niega a inventar un recurso', () => {
  for (const [o, p] of [[null, 'p-1'], [7, null], ['', 'p-1'], [7, ''], [undefined, undefined]]) {
    assert.throws(() => recursoDeAviso(o, p), /Propiedad sin identificar/);
  }
});

test('el espejo del navegador no se ha separado de la fuente', () => {
  /* Misma disciplina que pricing.js: si alguien arregla una y no la otra,
     la demostración y el servidor dejan de aplicar la misma regla. */
  const core = readFileSync(new URL('./fotos-core.mjs', import.meta.url), 'utf8');
  const espejo = readFileSync(new URL('./fotos.js', import.meta.url), 'utf8');

  const cuerpo = (texto, nombre) => {
    const i = texto.indexOf('function ' + nombre);
    let d = 0, k = texto.indexOf('{', i);
    const ini = k;
    for (;; k++) {
      if (texto[k] === '{') d++;
      else if (texto[k] === '}') d--;
      if (d === 0) break;
    }
    return texto.slice(ini, k + 1).replace(/\s+/g, ' ').trim();
  };

  for (const fn of ['recursoDeAviso', 'revisarFotosDeAviso']) {
    assert.equal(cuerpo(core, fn), cuerpo(espejo, fn), `${fn} divergió entre fotos-core.mjs y fotos.js`);
  }
  assert.match(espejo, new RegExp('MINIMO_FOTOS = ' + MINIMO_FOTOS));
});
