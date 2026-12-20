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
import { vigentesDe, filtroContratosVisibles } from '../lib/partes.js';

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

/* ─── El filtro de la lista dice lo mismo que la función de decisión ───
 *
 * `GET /api/payments/:id` resuelve por `vigentesDe` y `GET /api/payments` acota
 * con `filtroContratosVisibles`. Son la misma regla dicha dos veces, y
 * derivaron: la lista ignoraba la revocación y la ventana de vigencia, así que
 * a una participación revocada el detalle le daba 403 y la lista le daba todos
 * los pagos del contrato. Derivaron porque ninguna prueba ejercitaba la forma
 * de consulta. Estas la ejercitan sobre las mismas fijaciones.
 *
 * El filtro es un objeto `where` de Prisma, así que la prueba trae un
 * evaluador del subconjunto que ese objeto usa: OR, AND, igualdad escalar,
 * lte/gte y los operadores de relación none/some. Cualquier otro operador
 * lanza, para que ampliar el filtro sin ampliar el evaluador no pase callado.
 */
function casaFila(condicion, fila) {
  return Object.entries(condicion).every(([clave, valor]) => {
    if (clave === 'OR') return valor.some((c) => casaFila(c, fila));
    if (clave === 'AND') return valor.every((c) => casaFila(c, fila));
    const v = fila[clave] === undefined ? null : fila[clave];
    if (valor !== null && typeof valor === 'object' && !(valor instanceof Date)) {
      if ('lte' in valor) return v !== null && v <= valor.lte;
      if ('gte' in valor) return v !== null && v >= valor.gte;
      throw new Error('comparador no soportado: ' + Object.keys(valor).join(','));
    }
    return v === valor;
  });
}

function casaContrato(filtro, contract, filas) {
  return Object.entries(filtro).every(([clave, valor]) => {
    if (clave === 'OR') return valor.some((f) => casaContrato(f, contract, filas));
    if (clave === 'AND') return valor.every((f) => casaContrato(f, contract, filas));
    if (clave === 'parties') {
      if (valor.none) return !filas.some((f) => casaFila(valor.none, f));
      if (valor.some) return filas.some((f) => casaFila(valor.some, f));
      throw new Error('operador de relación no soportado: ' + Object.keys(valor).join(','));
    }
    return contract[clave] === valor;
  });
}

function listaVe(filas, userId) {
  return casaContrato(filtroContratosVisibles(userId, HOY), contrato, filas);
}

function detalleVe(filas, userId) {
  return puede(filas, userId, 'canViewPayments');
}

const CASOS = [
  ['sin filas, el titular histórico ve los pagos', [], 10],
  ['sin filas, el dueño histórico ve los pagos', [], 20],
  ['sin filas, un tercero no ve nada', [], 99],
  ['una participación revocada no ve los pagos', [
    { userId: 10, fromDate: '2026-01-01', toDate: null, revokedAt: new Date('2026-05-01'),
      canViewPayments: true }
  ], 10],
  ['una participación caducada no ve los pagos', [
    { userId: 10, fromDate: '2026-01-01', toDate: '2026-03-31', revokedAt: null,
      canViewPayments: true }
  ], 10],
  ['una participación que aún no empieza no ve los pagos', [
    { userId: 10, fromDate: '2026-09-01', toDate: null, revokedAt: null, canViewPayments: true }
  ], 10],
  ['canViewPayments en falso manda sobre el histórico', [
    { userId: 10, fromDate: '2026-01-01', toDate: null, revokedAt: null, canViewPayments: false }
  ], 10],
  ['un representante vigente sí ve los pagos', [
    { userId: 77, fromDate: '2026-01-01', toDate: null, revokedAt: null, canViewPayments: true }
  ], 77],
  ['revocada una y vigente otra, se ven los pagos', [
    { userId: 10, fromDate: '2026-01-01', toDate: null, revokedAt: new Date('2026-02-01'),
      canViewPayments: true },
    { userId: 10, fromDate: '2026-02-01', toDate: null, revokedAt: null, canViewPayments: true }
  ], 10],
  /* El caso de migrar-partes.mjs: fromDate = startDate futuro, así que el
     titular legítimo tiene fila que todavía no vale. Las dos formas tienen que
     negar, no una negar y la otra conceder. */
  ['una fila futura del propio titular no revive por el histórico', [
    { userId: 10, fromDate: '2026-12-01', toDate: null, revokedAt: null, canViewPayments: true }
  ], 10]
];

for (const [nombre, filas, userId] of CASOS) {
  test(`el filtro y la decisión coinciden: ${nombre}`, () => {
    assert.equal(listaVe(filas, userId), detalleVe(filas, userId), nombre);
  });
}
