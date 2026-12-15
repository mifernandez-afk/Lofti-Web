/**
 * Facultades por parte: quién firma y quién paga.
 *
 * El defecto que motivó este archivo: revocar una participación devolvía las
 * facultades en lugar de quitarlas. La consulta excluía las filas revocadas,
 * la lista quedaba vacía y se caía al respaldo histórico, que al titular le
 * concede canPay y canSign. No había ninguna prueba de autorización aquí, y
 * por eso el fallo sobrevivió hasta una auditoría.
 *
 * Se prueba `vigentesDe`, la decisión sin base de datos. Una regla de
 * autorización tiene que poder comprobarse en cada cambio, no solo cuando
 * alguien levanta un servidor.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vigentesDe } from '../lib/partes.js';

const contrato = { id: 1, tenantId: 10, ownerId: 20 };
const HOY = new Date('2026-06-15');

function puede(filas, userId, facultad) {
  return vigentesDe(filas, contrato, userId, HOY).some((p) => p[facultad] === true);
}

test('sin filas, el titular histórico conserva sus facultades', () => {
  assert.equal(puede([], 10, 'canPay'), true);
  assert.equal(puede([], 20, 'canSign'), true);
  assert.equal(puede([], 99, 'canPay'), false);
});

test('revocar una participación quita las facultades, no las devuelve', () => {
  const filas = [{
    contractId: 1, userId: 10, role: 'titular',
    fromDate: '2026-01-01', toDate: null, revokedAt: new Date('2026-05-01'),
    canPay: true, canSign: true
  }];
  /* Antes daba true: la lista quedaba vacía y volvía el respaldo histórico. */
  assert.equal(puede(filas, 10, 'canPay'), false, 'revocado no paga');
  assert.equal(puede(filas, 10, 'canSign'), false, 'revocado no firma');
  assert.equal(vigentesDe(filas, contrato, 10, HOY).length, 0);
});

test('una participación caducada tampoco revive por el histórico', () => {
  const filas = [{
    contractId: 1, userId: 10, role: 'titular',
    fromDate: '2026-01-01', toDate: '2026-03-31', revokedAt: null,
    canPay: true, canSign: true
  }];
  assert.equal(puede(filas, 10, 'canPay'), false);
});

test('una participación aún no empezada no concede nada', () => {
  const filas = [{
    contractId: 1, userId: 10, role: 'titular',
    fromDate: '2026-09-01', toDate: null, revokedAt: null,
    canPay: true, canSign: true
  }];
  assert.equal(puede(filas, 10, 'canPay'), false);
});

test('la fila manda sobre el histórico, en los dos sentidos', () => {
  /* Titular con canPay denegado: el histórico diría que sí, la fila que no. */
  const denegado = [{
    contractId: 1, userId: 10, role: 'titular',
    fromDate: '2026-01-01', toDate: null, revokedAt: null,
    canPay: false, canSign: true
  }];
  assert.equal(puede(denegado, 10, 'canPay'), false);
  assert.equal(puede(denegado, 10, 'canSign'), true);

  /* Y quien no es titular ni dueño sí puede, si su fila lo dice. */
  const representante = [{
    contractId: 1, userId: 77, role: 'representante',
    fromDate: '2026-01-01', toDate: null, revokedAt: null,
    canPay: true, canSign: false
  }];
  assert.equal(puede(representante, 77, 'canPay'), true);
  assert.equal(puede(representante, 77, 'canSign'), false);
});

test('revocada una y vigente otra, vale la vigente', () => {
  const filas = [
    { contractId: 1, userId: 10, role: 'titular', fromDate: '2026-01-01', toDate: null,
      revokedAt: new Date('2026-02-01'), canPay: true, canSign: true },
    { contractId: 1, userId: 10, role: 'titular', fromDate: '2026-02-01', toDate: null,
      revokedAt: null, canPay: true, canSign: false }
  ];
  assert.equal(puede(filas, 10, 'canPay'), true);
  assert.equal(puede(filas, 10, 'canSign'), false, 'la revocada no aporta su canSign');
});
