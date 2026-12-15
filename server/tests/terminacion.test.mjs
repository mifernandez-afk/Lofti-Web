/**
 * Máquina de estados del término de contrato.
 *
 * El defecto que motivó este archivo: el camino directo estaba cerrado —quien
 * abría la solicitud no podía aceptar su propia propuesta— pero tras una
 * contrapropuesta de la otra parte, «iniciador» seguía siendo quien abrió. Eso
 * le permitía contraproponer sobre la contrapropuesta, aceptarse a sí mismo y
 * formalizar: un arriendo terminado «de común acuerdo» que la otra parte nunca
 * acordó, con una bitácora de aspecto normal.
 *
 * El script e2e probaba solo el camino directo. Por eso pasaba en verde.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { revisarTransicion } from '../lib/terminacion.js';

const contrato = { id: 1, tenantId: 10, ownerId: 20, version: 1, status: 'active' };
const INICIADOR = 10;
const CONTRAPARTE = 20;
const respaldo = { evidenceKind: 'acuerdo', evidenceRef: 'acta-1', effectiveEndDate: '2026-06-30' };

function revisar(status, hasta, userId, ultimoProponenteId, evidencia = null, via = 'mutuo_acuerdo') {
  return revisarTransicion({
    solicitud: { via, status, initiatorId: INICIADOR, contractVersion: 1 },
    contrato, userId, hasta, evidencia, ultimoProponenteId
  });
}

test('nadie acepta la propuesta que él mismo hizo', () => {
  const directo = revisar('enviada', 'acuerdo_pendiente_formalizacion', INICIADOR, INICIADOR);
  assert.equal(directo.ok, false);
  assert.equal(directo.codigo, 403);
});

test('el rodeo por contrapropuesta no termina un contrato por una sola voluntad', () => {
  /* La contraparte contrapropone: hasta aquí, legítimo. */
  assert.equal(revisar('enviada', 'contrapropuesta', CONTRAPARTE, INICIADOR).ok, true);

  /* El iniciador contrapropone encima: también legítimo, sigue negociando. */
  assert.equal(revisar('contrapropuesta', 'contrapropuesta', INICIADOR, CONTRAPARTE).ok, true);

  /* Y ahora intenta aceptar lo que acaba de proponer él. Aquí se corta. */
  const propio = revisar('contrapropuesta', 'acuerdo_pendiente_formalizacion', INICIADOR, INICIADOR);
  assert.equal(propio.ok, false, 'aceptarse a sí mismo no vale');
  assert.equal(propio.codigo, 403);
  assert.match(propio.error, /otra parte/);
});

test('el acuerdo real sigue siendo posible, en los dos sentidos', () => {
  /* La contraparte acepta la propuesta del iniciador. */
  assert.equal(revisar('enviada', 'acuerdo_pendiente_formalizacion', CONTRAPARTE, INICIADOR).ok, true);
  /* Y el iniciador acepta la contrapropuesta de la otra parte. */
  assert.equal(revisar('contrapropuesta', 'acuerdo_pendiente_formalizacion', INICIADOR, CONTRAPARTE).ok, true);
  /* Formalizar tras un acuerdo auténtico. */
  const f = revisar('acuerdo_pendiente_formalizacion', 'formalizada', INICIADOR, CONTRAPARTE, respaldo);
  assert.equal(f.ok, true);
});

test('el común acuerdo no se formaliza saltándose la aceptación', () => {
  const r = revisar('enviada', 'formalizada', INICIADOR, CONTRAPARTE, respaldo);
  assert.equal(r.ok, false);
  assert.equal(r.codigo, 409);
});

test('formalizar sin respaldo se rechaza con 422', () => {
  const r = revisar('acuerdo_pendiente_formalizacion', 'formalizada', INICIADOR, CONTRAPARTE, null);
  assert.equal(r.ok, false);
  assert.equal(r.codigo, 422);
});

test('quien no es parte del contrato no toca nada', () => {
  const r = revisar('enviada', 'contrapropuesta', 999, INICIADOR);
  assert.equal(r.ok, false);
  assert.equal(r.codigo, 403);
});
