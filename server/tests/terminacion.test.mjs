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

/* La fecha propuesta es la misma que trae `respaldo`: en una vía que exige
   aceptación, formalizar en otra fecha ya no se admite. */
function revisar(status, hasta, userId, ultimoProponenteId, evidencia = null, via = 'mutuo_acuerdo',
                 proposedEndDate = '2026-06-30') {
  return revisarTransicion({
    solicitud: { via, status, initiatorId: INICIADOR, contractVersion: 1, proposedEndDate },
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

test('un común acuerdo se formaliza en la fecha aceptada, no en otra', () => {
  /* Quien formaliza mandaba la fecha que quisiera, incluso anterior a la
     aceptada, y el arriendo quedaba terminado en una fecha que nadie pactó. */
  const otraFecha = { evidenceKind: 'acuerdo', evidenceRef: 'acta-1', effectiveEndDate: '2026-04-30' };
  const r = revisar('acuerdo_pendiente_formalizacion', 'formalizada', INICIADOR, CONTRAPARTE, otraFecha);
  assert.equal(r.ok, false);
  assert.equal(r.codigo, 422);
  assert.match(r.error, /fecha aceptada/);
});

test('sin fecha propuesta, un común acuerdo no se formaliza con cualquiera', () => {
  /* proposedEndDate es opcional al abrir: si el guarda la cortocircuitara,
     omitirla bastaría para reabrir el agujero entero. */
  const r = revisar('acuerdo_pendiente_formalizacion', 'formalizada', INICIADOR, CONTRAPARTE,
    respaldo, 'mutuo_acuerdo', null);
  assert.equal(r.ok, false);
  assert.equal(r.codigo, 422);
  assert.match(r.error, /fecha propuesta/);
});

test('una vía sin aceptación no queda atada a ninguna fecha propuesta', () => {
  const r = revisar('enviada', 'formalizada', INICIADOR, CONTRAPARTE,
    { evidenceKind: 'constancia_de_aviso', evidenceRef: 'carta-1', effectiveEndDate: '2026-09-30' },
    'aviso_no_renovacion', null);
  assert.equal(r.ok, true);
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

test('cada vía exige su propio respaldo, no cualquiera', () => {
  /* Un término por no renovación no se acredita con un «acuerdo». */
  const malo = revisarTransicion({
    solicitud: { via: 'aviso_no_renovacion', status: 'enviada', initiatorId: INICIADOR, contractVersion: 1 },
    contrato, userId: INICIADOR, hasta: 'formalizada',
    evidencia: { evidenceKind: 'acuerdo', evidenceRef: 'r', effectiveEndDate: '2026-06-30' },
    ultimoProponenteId: INICIADOR
  });
  assert.equal(malo.ok, false);
  assert.equal(malo.codigo, 422);
  assert.equal(malo.respaldoRequerido, 'constancia_de_aviso');

  const bueno = revisarTransicion({
    solicitud: { via: 'aviso_no_renovacion', status: 'enviada', initiatorId: INICIADOR, contractVersion: 1 },
    contrato, userId: INICIADOR, hasta: 'formalizada',
    evidencia: { evidenceKind: 'constancia_de_aviso', evidenceRef: 'carta-certificada-9', effectiveEndDate: '2026-06-30' },
    ultimoProponenteId: INICIADOR
  });
  assert.equal(bueno.ok, true);
});

test('la fecha de término tiene que ser una fecha real', () => {
  for (const fecha of ['cualquier cosa', '2026-02-31', '30-06-2026', '']) {
    const r = revisarTransicion({
      solicitud: { via: 'aviso_no_renovacion', status: 'enviada', initiatorId: INICIADOR, contractVersion: 1 },
      contrato, userId: INICIADOR, hasta: 'formalizada',
      evidencia: { evidenceKind: 'constancia_de_aviso', evidenceRef: 'r', effectiveEndDate: fecha },
      ultimoProponenteId: INICIADOR
    });
    assert.equal(r.ok, false, `«${fecha}» no debería valer como fecha`);
    assert.equal(r.codigo, 422);
  }
});

test('el término no puede ser anterior al inicio del arriendo', () => {
  const r = revisarTransicion({
    solicitud: { via: 'aviso_no_renovacion', status: 'enviada', initiatorId: INICIADOR, contractVersion: 1 },
    contrato: { ...contrato, startDate: '2026-01-01' },
    userId: INICIADOR, hasta: 'formalizada',
    evidencia: { evidenceKind: 'constancia_de_aviso', evidenceRef: 'r', effectiveEndDate: '2025-12-01' },
    ultimoProponenteId: INICIADOR
  });
  assert.equal(r.ok, false);
  assert.equal(r.codigo, 422);
});
